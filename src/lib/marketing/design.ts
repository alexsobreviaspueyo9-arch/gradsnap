// Pure helpers for the design step: slide-text guardrails, download filenames,
// and the "copy caption + hashtags" format. No React, no DB — unit-tested and
// shared by the render route and the admin UI.

import type { MarketingSlide } from '@/types/database'
import { validatePost, type PostValidation } from './posts'
import { STATIC_FORMATS, type StaticFormat } from './brand'

export function isStaticFormat(format: string): format is StaticFormat {
  return (STATIC_FORMATS as string[]).includes(format)
}

// Flatten slides to one block of text for validation.
export function slidesText(slides: MarketingSlide[]): string {
  return slides.map((s) => [s.headline, s.sub].filter((t) => t.trim()).join('\n')).join('\n')
}

// Guardrail: the slide text must pass the same forbidden-claim rules as a post
// (no "free", no invented numbers, no VT-endorsement wording). We reuse
// validatePost and keep only the forbidden-claim reasons — the asset-note and
// hashtag rules don't apply to rendered slide copy.
export function validateSlides(slides: MarketingSlide[]): PostValidation {
  const reasons = validatePost({
    channel: 'tiktok', // avoids the Instagram hashtag cap
    format: 'reel',
    caption: slidesText(slides),
    hashtags: [],
    asset_note: 'rendered', // avoids the missing-asset rule
  }).reasons.filter((r) => r.startsWith('forbidden:'))
  return { ok: reasons.length === 0, reasons }
}

// Download name, e.g. 2026-12-07_carousel_01.png (slide index is 0-based input).
export function slideFileName(scheduledFor: string | null, format: string, index: number): string {
  const date = scheduledFor ?? 'undated'
  return `${date}_${format}_${String(index + 1).padStart(2, '0')}.png`
}

// Caption, a blank line, then hashtags joined by spaces — ready to paste.
export function captionWithHashtags(caption: string | null, hashtags: string[]): string {
  const tags = (hashtags ?? []).join(' ')
  return [caption ?? '', tags].map((s) => s.trim()).filter(Boolean).join('\n\n')
}
