// Pure validation + helpers for generated marketing posts. No LLM, no DB — used
// by the generation action and unit-tested directly.

import { z } from 'zod'
import { FORBIDDEN_PATTERNS } from './facts'
import { MARKET_IDS, type MarketingChannel, type MarketingFormat } from '@/types/database'

export const CHANNELS = ['instagram', 'tiktok', 'email'] as const
export const FORMATS = ['reel', 'carousel', 'story', 'post', 'email'] as const

// One post as the model is asked to return it. formula_name is resolved to a
// formula_id by the caller; utm_url and status are set server-side, not by the model.
export const generatedPostSchema = z.object({
  channel: z.enum(CHANNELS),
  format: z.enum(FORMATS),
  // The market this post belongs to. Optional in the input: the importer/seed
  // supplies it (from the chosen market, or the legacy audience mapped to one).
  market: z.enum(MARKET_IDS).optional(),
  week: z.number().int().min(1).max(12),
  scheduled_for: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  formula_name: z.string().nullable().optional(),
  caption: z.string().min(1),
  hashtags: z.array(z.string()).max(30).default([]),
  script: z.string().nullable().optional(),
  shot_list: z.string().nullable().optional(),
  target_note: z.string().nullable().optional(),
  asset_note: z.string().nullable().optional(),
  // Which marketing tool made or assisted this post (e.g. comfyui, cinematic-film, higgsfield-brief). Free-form.
  tool: z.string().max(40).nullable().optional(),
  // True when any visual is AI-generated; validatePost then requires the upload-label reminder in asset_note.
  ai_generated: z.boolean().default(false),
  // Static-format slides rendered into images. Reels have none. sub may be empty.
  slides: z
    .array(z.object({ headline: z.string().min(1), sub: z.string().default('') }))
    .nullable()
    .optional(),
})
export type GeneratedPost = z.infer<typeof generatedPostSchema>

export const generatedCalendarSchema = z.object({ posts: z.array(generatedPostSchema).min(1) })

// Shared JSON parsing for the Import box (and any seed path). Accepts the
// generator shape { "posts": [ … ] } or a bare array [ … ], and maps the seed
// file's `formula` alias onto `formula_name`. Any per-post `audience` is ignored
// (the caller supplies the audience); unknown keys are dropped by the schema.
export function normalizeCalendarInput(raw: unknown): unknown {
  const arr = Array.isArray(raw) ? raw : (raw as { posts?: unknown })?.posts
  if (!Array.isArray(arr)) return raw
  const posts = arr.map((p) => {
    if (!p || typeof p !== 'object') return p
    const obj = p as Record<string, unknown>
    if ('formula_name' in obj || !('formula' in obj)) return obj
    const { formula, ...rest } = obj
    return { ...rest, formula_name: formula ?? null }
  })
  return { posts }
}

export function parseCalendarJson(
  json: string
): { ok: true; posts: GeneratedPost[] } | { ok: false; error: string } {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, error: 'That is not valid JSON.' }
  }
  const parsed = generatedCalendarSchema.safeParse(normalizeCalendarInput(data))
  if (!parsed.success) {
    return {
      ok: false,
      error: 'JSON does not match the post format. Expected an object with a "posts" array, or a bare array of posts.',
    }
  }
  return { ok: true, posts: parsed.data.posts }
}

// Idempotency: a post is "already there" when its date, channel, format and
// caption all match an existing one.
export type PostKeyParts = { scheduled_for?: string | null; channel: string; format: string; caption: string | null }

export function postDedupeKey(p: PostKeyParts): string {
  return [p.scheduled_for ?? '', p.channel, p.format, p.caption ?? ''].join('|')
}

// Keep only the posts not already present (by key), deduping within the batch too.
export function partitionNewPosts<T extends PostKeyParts>(
  incoming: T[],
  existing: PostKeyParts[]
): { fresh: T[]; skipped: number } {
  const seen = new Set(existing.map(postDedupeKey))
  const fresh: T[] = []
  let skipped = 0
  for (const p of incoming) {
    const key = postDedupeKey(p)
    if (seen.has(key)) {
      skipped += 1
      continue
    }
    seen.add(key)
    fresh.push(p)
  }
  return { fresh, skipped }
}

export type PostValidation = { ok: boolean; reasons: string[] }

type ValidatablePost = {
  channel: MarketingChannel
  format: MarketingFormat
  caption: string
  hashtags: string[]
  script?: string | null
  shot_list?: string | null
  asset_note?: string | null
  ai_generated?: boolean
}

const VISUAL_REFERENCE = /\b(photo|image|footage|video|clip|b-roll|screenshot|screen recording|shot)\b/i
const VISUAL_FORMATS: MarketingFormat[] = ['reel', 'carousel', 'story', 'post']
// AI-generated visuals must carry this reminder in asset_note so the human turns on
// Instagram's AI label at upload. The agent never renders AI people shown as real
// students, customers or photographers (enforced in the comfyui/higgsfield-brief skills).
export const AI_UPLOAD_LABEL = 'Turn on AI label on upload'

// Forbidden claims anywhere in the copy; the Instagram hashtag cap; and the rule
// that any post referencing an image or footage must carry an asset_note.
export function validatePost(post: ValidatablePost): PostValidation {
  const reasons: string[] = []
  const copy = [post.caption, post.script ?? '', post.shot_list ?? '', ...(post.hashtags ?? [])].join('\n')

  for (const { tag, re } of FORBIDDEN_PATTERNS) {
    if (re.test(copy)) reasons.push(`forbidden:${tag}`)
  }

  if (post.channel === 'instagram' && (post.hashtags?.length ?? 0) > 5) {
    reasons.push('hashtags:over_5_instagram')
  }

  const referencesAsset = VISUAL_FORMATS.includes(post.format) || VISUAL_REFERENCE.test(copy)
  if (referencesAsset && !(post.asset_note ?? '').trim()) {
    reasons.push('missing:asset_note')
  }

  if (post.ai_generated && !(post.asset_note ?? '').includes(AI_UPLOAD_LABEL)) {
    reasons.push('ai:missing_upload_label')
  }

  return { ok: reasons.length === 0, reasons }
}

function sixGrams(text: string): Set<string> {
  const words = (text ?? '').toLowerCase().match(/[a-z0-9']+/g) ?? []
  const grams = new Set<string>()
  for (let i = 0; i + 6 <= words.length; i++) grams.add(words.slice(i, i + 6).join(' '))
  return grams
}

// A script is original if it shares no 6-word run with any formula source_note.
export function checkOriginality(script: string | null | undefined, sourceNotes: string[]): PostValidation {
  const scriptGrams = sixGrams(script ?? '')
  if (scriptGrams.size === 0) return { ok: true, reasons: [] }
  for (const note of sourceNotes) {
    for (const gram of sixGrams(note)) {
      if (scriptGrams.has(gram)) return { ok: false, reasons: ['originality:formula_overlap'] }
    }
  }
  return { ok: true, reasons: [] }
}

// Approval gate: a post can't be approved while flagged, or when it references
// an asset but consent hasn't been confirmed. Pure so it can be unit-tested and
// reused by the server action.
export function canApprove(post: { flagged: string | null; asset_note: string | null; consent_confirmed: boolean }): {
  ok: boolean
  reason?: string
} {
  if (post.flagged) return { ok: false, reason: 'flagged' }
  if ((post.asset_note ?? '').trim() && !post.consent_confirmed) return { ok: false, reason: 'consent_required' }
  return { ok: true }
}

// site URL + campaign params. Social channels are utm_medium=social, email=email.
// `campaign` is the market id (utm_campaign), so links attribute to the market.
export function buildUtmUrl(
  siteUrl: string,
  channel: MarketingChannel,
  campaign: string,
  postId: string
): string {
  const base = siteUrl.replace(/\/+$/, '')
  const medium = channel === 'email' ? 'email' : 'social'
  const params = new URLSearchParams({
    utm_source: channel,
    utm_medium: medium,
    utm_campaign: campaign,
    utm_content: postId,
  })
  return `${base}/?${params.toString()}`
}
