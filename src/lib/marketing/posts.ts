// Pure validation + helpers for generated marketing posts. No LLM, no DB — used
// by the generation action and unit-tested directly.

import { z } from 'zod'
import { FORBIDDEN_PATTERNS } from './facts'
import type { MarketingAudience, MarketingChannel, MarketingFormat } from '@/types/database'

export const CHANNELS = ['instagram', 'tiktok', 'email'] as const
export const FORMATS = ['reel', 'carousel', 'story', 'post', 'email'] as const

// One post as the model is asked to return it. formula_name is resolved to a
// formula_id by the caller; utm_url and status are set server-side, not by the model.
export const generatedPostSchema = z.object({
  channel: z.enum(CHANNELS),
  format: z.enum(FORMATS),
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
})
export type GeneratedPost = z.infer<typeof generatedPostSchema>

export const generatedCalendarSchema = z.object({ posts: z.array(generatedPostSchema).min(1) })

export type PostValidation = { ok: boolean; reasons: string[] }

type ValidatablePost = {
  channel: MarketingChannel
  format: MarketingFormat
  caption: string
  hashtags: string[]
  script?: string | null
  shot_list?: string | null
  asset_note?: string | null
}

const VISUAL_REFERENCE = /\b(photo|image|footage|video|clip|b-roll|screenshot|screen recording|shot)\b/i
const VISUAL_FORMATS: MarketingFormat[] = ['reel', 'carousel', 'story', 'post']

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
export function buildUtmUrl(
  siteUrl: string,
  channel: MarketingChannel,
  audience: MarketingAudience,
  postId: string
): string {
  const base = siteUrl.replace(/\/+$/, '')
  const medium = channel === 'email' ? 'email' : 'social'
  const params = new URLSearchParams({
    utm_source: channel,
    utm_medium: medium,
    utm_campaign: audience,
    utm_content: postId,
  })
  return `${base}/?${params.toString()}`
}
