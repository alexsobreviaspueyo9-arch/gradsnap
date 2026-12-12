'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { SITE_URL } from '@/lib/site'
import { isModelEnabled, calendarWithModel } from '@/lib/marketing/model'
import { MARKETING_SYSTEM, buildCalendarUserPrompt, extractJson } from '@/lib/marketing/prompt'
import { AUDIENCE_BRIEFS } from '@/lib/marketing/audiences'
import {
  generatedCalendarSchema,
  parseCalendarJson,
  partitionNewPosts,
  validatePost,
  checkOriginality,
  buildUtmUrl,
  canApprove,
  type GeneratedPost,
} from '@/lib/marketing/posts'
import { MARKETING_AUDIENCES, type MarketId, type MarketingAudience } from '@/types/database'
import { marketIdForAudience, isMarketId } from '@/lib/marketing/markets'
import type { MarketingFormula } from '@/lib/marketing/types'

type Result = { ok: boolean; error?: string; created?: number; flagged?: number }

const audienceSchema = z.enum(MARKETING_AUDIENCES as unknown as [MarketingAudience, ...MarketingAudience[]])

function nyToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
}

// Build one DB row from a validated generated piece. utm_url needs the id, so we
// mint it here (one insert, no follow-up update). status always starts 'draft'.
function toRow(post: GeneratedPost, audience: MarketingAudience, formulaId: string | null, flagged: string | null) {
  const id = randomUUID()
  // Market is primary; derive it from the audience unless the post names one.
  const market = post.market ?? marketIdForAudience(audience)
  return {
    id,
    audience,
    market,
    channel: post.channel,
    format: post.format,
    formula_id: formulaId,
    week: post.week,
    scheduled_for: post.scheduled_for ?? null,
    caption: post.caption,
    hashtags: post.hashtags ?? [],
    script: post.script ?? null,
    shot_list: post.shot_list ?? null,
    target_note: post.target_note ?? null,
    asset_note: post.asset_note ?? null,
    tool: post.tool ?? null,
    ai_generated: post.ai_generated ?? false,
    slides: post.slides ?? null,
    consent_confirmed: false,
    utm_url: buildUtmUrl(SITE_URL, post.channel, market, id),
    status: 'draft' as const,
    flagged,
  }
}

// One validation+originality pass for a piece. Returns the fail reasons (empty = ok).
function screen(post: GeneratedPost, sourceNotes: string[]): string[] {
  const v = validatePost(post)
  const o = checkOriginality(post.script, sourceNotes)
  return [...v.reasons, ...o.reasons]
}

export async function generateCalendar(audience: MarketingAudience, weeks = 8): Promise<Result> {
  await requireAdmin()
  const parsedAudience = audienceSchema.safeParse(audience)
  if (!parsedAudience.success) return { ok: false, error: 'Unknown audience.' }
  if (!isModelEnabled()) return { ok: false, error: 'Set ANTHROPIC_API_KEY to generate a calendar.' }

  const service = createServiceClient()
  const { data: formulas } = await service.from('marketing_formulas').select('*').eq('active', true)
  const active: MarketingFormula[] = formulas ?? []
  const formulaIdByName = new Map(active.map((f) => [f.name, f.id]))
  const sourceNotes = active.map((f) => f.source_note ?? '').filter(Boolean)
  const brief = AUDIENCE_BRIEFS[parsedAudience.data]

  const user = buildCalendarUserPrompt({
    audienceLabel: brief.label,
    brief,
    formulas: active,
    weeks,
    today: nyToday(),
  })

  const raw = await calendarWithModel(MARKETING_SYSTEM, user)
  if (!raw) return { ok: false, error: 'The model did not return a calendar. Try again.' }

  let posts: GeneratedPost[]
  try {
    const parsed = generatedCalendarSchema.safeParse(JSON.parse(extractJson(raw)))
    if (!parsed.success) return { ok: false, error: 'The generated calendar was not valid. Try again.' }
    posts = parsed.data.posts
  } catch {
    return { ok: false, error: 'Could not read the generated calendar. Try again.' }
  }

  const rows: ReturnType<typeof toRow>[] = []
  let flaggedCount = 0
  for (const post of posts) {
    let piece = post
    let reasons = screen(piece, sourceNotes)

    // On failure, regenerate this one piece once; else save it flagged.
    if (reasons.length > 0) {
      const retry = await regeneratePiece(piece, parsedAudience.data, active, user)
      if (retry) {
        const retryReasons = screen(retry, sourceNotes)
        if (retryReasons.length === 0) {
          piece = retry
          reasons = []
        }
      }
    }

    const formulaId = piece.formula_name ? (formulaIdByName.get(piece.formula_name) ?? null) : null
    const flagged = reasons.length > 0 ? reasons.join(', ') : null
    if (flagged) flaggedCount += 1
    rows.push(toRow(piece, parsedAudience.data, formulaId, flagged))
  }

  const { error } = await service.from('marketing_posts').insert(rows)
  if (error) {
    console.error('Inserting marketing posts failed:', error.message)
    return { ok: false, error: 'Could not save the calendar.' }
  }

  revalidatePath('/admin/marketing')
  return { ok: true, created: rows.length, flagged: flaggedCount }
}

export type ImportRejection = { index: number; reasons: string[] }
export type ImportResult = {
  ok: boolean
  error?: string
  created?: number
  skipped?: number
  rejected?: ImportRejection[]
}

// Make sure every referenced formula name exists, then return a name -> id map so
// posts can be linked. A name that isn't in the table yet is inserted minimally
// (name + placeholder hook_type); existing formulas are reused, never duplicated.
async function ensureFormulas(
  service: ReturnType<typeof createServiceClient>,
  names: string[]
): Promise<Map<string, string>> {
  const { data: rows } = await service.from('marketing_formulas').select('id, name')
  const byName = new Map<string, string>((rows ?? []).map((r) => [r.name, r.id]))
  const missing = names.filter((n) => !byName.has(n))
  if (missing.length > 0) {
    const { data: inserted } = await service
      .from('marketing_formulas')
      .insert(missing.map((name) => ({ name, hook_type: 'imported' })))
      .select('id, name')
    for (const r of inserted ?? []) byName.set(r.name, r.id)
  }
  return byName
}

// Import a calendar from pasted JSON instead of the model. Accepts either the
// generator's shape { "posts": [ … ] } or a bare array [ … ] of the same posts.
// Each post object:
//   channel:       "instagram" | "tiktok" | "email"      (required)
//   format:        "reel" | "carousel" | "story" | "post" | "email"  (required)
//   week:          integer 1-12                           (required)
//   caption:       string                                 (required)
//   scheduled_for: "YYYY-MM-DD" | null                    (optional)
//   formula | formula_name: string, matched/created by name (optional)
//   hashtags:      string[]                               (optional)
//   script, shot_list, target_note, asset_note: string | null         (optional)
//   audience:      ignored — the current audience tab is used
// Posts already present (same date + channel + format + caption) are skipped.
// The rest run through validatePost + checkOriginality; passers are inserted as
// drafts, failures are returned with their reasons (0-based index in the input).
export async function importCalendar(audience: MarketingAudience, json: string): Promise<ImportResult> {
  await requireAdmin()
  const parsedAudience = audienceSchema.safeParse(audience)
  if (!parsedAudience.success) return { ok: false, error: 'Unknown audience.' }

  const parsed = parseCalendarJson(json)
  if (!parsed.ok) return { ok: false, error: parsed.error }

  const service = createServiceClient()

  const names = [...new Set(parsed.posts.map((p) => p.formula_name).filter((n): n is string => Boolean(n)))]
  const formulaIdByName = await ensureFormulas(service, names)
  const { data: formulaRows } = await service.from('marketing_formulas').select('source_note')
  const sourceNotes = (formulaRows ?? []).map((f) => f.source_note ?? '').filter(Boolean)

  // Skip posts already loaded for this audience (idempotent re-imports).
  const { data: existing } = await service
    .from('marketing_posts')
    .select('scheduled_for, channel, format, caption')
    .eq('audience', parsedAudience.data)
  const indexed = parsed.posts.map((post, index) => ({ ...post, index }))
  const { fresh, skipped } = partitionNewPosts(indexed, existing ?? [])

  const rows: ReturnType<typeof toRow>[] = []
  const rejected: ImportRejection[] = []
  for (const post of fresh) {
    const reasons = screen(post, sourceNotes)
    if (reasons.length > 0) {
      rejected.push({ index: post.index, reasons })
      continue
    }
    const formulaId = post.formula_name ? (formulaIdByName.get(post.formula_name) ?? null) : null
    rows.push(toRow(post, parsedAudience.data, formulaId, null))
  }

  if (rows.length > 0) {
    const { error } = await service.from('marketing_posts').insert(rows)
    if (error) {
      console.error('Importing marketing posts failed:', error.message)
      // Admin-only tool: surface the DB message so the cause is visible.
      return { ok: false, error: `Could not save the imported posts: ${error.message}` }
    }
    revalidatePath('/admin/marketing')
  }

  return { ok: true, created: rows.length, skipped, rejected }
}

// Ask the model for a single replacement piece for the same audience.
async function regeneratePiece(
  piece: GeneratedPost,
  audience: MarketingAudience,
  active: MarketingFormula[],
  baseUser: string
): Promise<GeneratedPost | null> {
  const brief = AUDIENCE_BRIEFS[audience]
  void active
  const user = [
    baseUser,
    '',
    `Regenerate exactly ONE replacement post for week ${piece.week} on ${piece.channel} (${piece.format}).`,
    'It failed the content rules; write a compliant original replacement. Return {"posts": [ <one post> ]}.',
    `Keep the tone: ${brief.tone}.`,
  ].join('\n')
  const raw = await calendarWithModel(MARKETING_SYSTEM, user, 1500)
  if (!raw) return null
  try {
    const parsed = generatedCalendarSchema.safeParse(JSON.parse(extractJson(raw)))
    return parsed.success ? (parsed.data.posts[0] ?? null) : null
  } catch {
    return null
  }
}

// ---- Post actions ---------------------------------------------------------

export async function approvePost(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin()
  const service = createServiceClient()
  const { data: post } = await service
    .from('marketing_posts')
    .select('flagged, asset_note, consent_confirmed')
    .eq('id', id)
    .maybeSingle()
  if (!post) return { ok: false, error: 'Post not found.' }
  const gate = canApprove(post)
  if (!gate.ok) {
    return {
      ok: false,
      error: gate.reason === 'flagged' ? 'Resolve the flag before approving.' : 'Confirm consent for the asset before approving.',
    }
  }
  const { error } = await service.from('marketing_posts').update({ status: 'approved' }).eq('id', id)
  if (error) return { ok: false, error: 'Could not approve the post.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

export async function rejectPost(id: string): Promise<{ ok: boolean }> {
  await requireAdmin()
  await createServiceClient().from('marketing_posts').update({ status: 'rejected' }).eq('id', id)
  revalidatePath('/admin/marketing')
  return { ok: true }
}

const editSchema = z.object({
  caption: z.string().min(1).max(4000),
  hashtags: z.array(z.string().max(60)).max(30),
  script: z.string().max(8000).nullable(),
  shot_list: z.string().max(8000).nullable(),
  target_note: z.string().max(400).nullable(),
  asset_note: z.string().max(400).nullable(),
})

export async function editPost(id: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin()
  const parsed = editSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Invalid edit.' }
  const { error } = await createServiceClient().from('marketing_posts').update(parsed.data).eq('id', id)
  if (error) return { ok: false, error: 'Could not save the edit.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

export async function setConsent(id: string, confirmed: boolean): Promise<{ ok: boolean }> {
  await requireAdmin()
  await createServiceClient().from('marketing_posts').update({ consent_confirmed: confirmed }).eq('id', id)
  revalidatePath('/admin/marketing')
  return { ok: true }
}

export async function markPosted(id: string, postedUrl: string | null): Promise<{ ok: boolean }> {
  await requireAdmin()
  const url = (postedUrl ?? '').trim()
  await createServiceClient()
    .from('marketing_posts')
    .update({ status: 'posted', posted_url: url || null })
    .eq('id', id)
  revalidatePath('/admin/marketing')
  return { ok: true }
}

// Design step: mark a rendered post as published, saving today's date (NY).
export async function markPublished(id: string): Promise<{ ok: boolean }> {
  await requireAdmin()
  await createServiceClient()
    .from('marketing_posts')
    .update({ status: 'posted', published_at: nyToday() })
    .eq('id', id)
  revalidatePath('/admin/marketing')
  return { ok: true }
}

// Upload an optional photo background to the admin-only bucket, keyed by post id.
// Never fetches images from anywhere — the admin picks the file.
export async function uploadMarketingAsset(postId: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin()
  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'No file selected.' }
  if (!file.type.startsWith('image/')) return { ok: false, error: 'The asset must be an image.' }
  const { error } = await createServiceClient()
    .storage.from('marketing-assets')
    .upload(postId, file, { upsert: true, contentType: file.type })
  if (error) return { ok: false, error: `Upload failed: ${error.message}` }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

// ---- Market strategy actions ----------------------------------------------

// Approve a market's strategy (the human gate). Flips marketing_markets.status to
// 'approved' and stamps approved_at. The strategy copy itself lives in the file.
export async function approveMarketStrategy(market: MarketId): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin()
  if (!isMarketId(market)) return { ok: false, error: 'Unknown market.' }
  const { error } = await createServiceClient()
    .from('marketing_markets')
    .update({ status: 'approved', approved_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', market)
  if (error) return { ok: false, error: 'Could not approve the strategy.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

// ---- Formula actions ------------------------------------------------------

const formulaSchema = z.object({
  name: z.string().min(1).max(120),
  hook_type: z.string().min(1).max(60),
  beats: z.array(z.string().max(200)).max(12),
  duration_s: z.number().int().min(1).max(600).nullable(),
  text_style: z.string().max(120).nullable(),
  cta: z.string().max(200).nullable(),
  audiences: z.array(z.enum(MARKETING_AUDIENCES as unknown as [MarketingAudience, ...MarketingAudience[]])).max(4),
  source_note: z.string().max(600).nullable(),
})

export async function createFormula(input: unknown): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin()
  const parsed = formulaSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Invalid formula.' }
  const { error } = await createServiceClient().from('marketing_formulas').insert(parsed.data)
  if (error) return { ok: false, error: error.message.includes('duplicate') ? 'A formula with that name exists.' : 'Could not save.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

export async function updateFormula(id: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin()
  const parsed = formulaSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Invalid formula.' }
  const { error } = await createServiceClient().from('marketing_formulas').update(parsed.data).eq('id', id)
  if (error) return { ok: false, error: 'Could not save.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

export async function setFormulaActive(id: string, active: boolean): Promise<{ ok: boolean }> {
  await requireAdmin()
  await createServiceClient().from('marketing_formulas').update({ active }).eq('id', id)
  revalidatePath('/admin/marketing')
  return { ok: true }
}
