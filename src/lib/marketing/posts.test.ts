import { describe, expect, it } from 'vitest'
import {
  validatePost,
  checkOriginality,
  buildUtmUrl,
  canApprove,
  parseCalendarJson,
  partitionNewPosts,
  generatedCalendarSchema,
  generatedPostSchema,
  AI_UPLOAD_LABEL,
} from './posts'

const base = {
  channel: 'instagram' as const,
  format: 'post' as const,
  caption: 'Plan your graduation photos in Blacksburg.',
  hashtags: ['#grad'],
  asset_note: 'Campus landmark photo',
}

describe('validatePost — forbidden claims', () => {
  it('flags the word free', () => {
    const r = validatePost({ ...base, caption: 'Book a free session today!' })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:free')
  })

  it('flags invented demand numbers', () => {
    const r = validatePost({ ...base, caption: 'Over 200 students already booked.' })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:demand_numbers')
  })

  it('flags VT endorsement wording', () => {
    const r = validatePost({ ...base, caption: 'Officially endorsed by Virginia Tech.' })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:vt_endorsement')
  })

  it('passes clean compliant copy', () => {
    expect(validatePost(base).ok).toBe(true)
  })
})

describe('validatePost — VT colors, prices and invented numbers', () => {
  it.each([
    ['maroon and orange in the shot list', { shot_list: 'Motion graphics. Maroon and orange.' }, 'forbidden:vt_colors'],
    ['a VT hex colour', { shot_list: 'Background #861F41' }, 'forbidden:vt_colors'],
    ['burnt orange', { caption: 'Burnt orange graduation vibes.' }, 'forbidden:vt_colors'],
    ['a dollar price', { caption: 'Sessions from $150.' }, 'forbidden:price'],
    ['a price in words', { caption: 'Only 99 dollars.' }, 'forbidden:price'],
    ['a made-up percentage', { caption: '90% of seniors wish they booked earlier.' }, 'forbidden:stat_claim'],
  ])('flags %s', (_label, change, reason) => {
    const r = validatePost({ ...base, ...change })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain(reason)
  })

  it('passes the GradSnap palette and a grounded date countdown', () => {
    const r = validatePost({
      ...base,
      format: 'story',
      caption: '150 days until University Commencement on May 14.',
      shot_list: 'Static story, GradSnap brand colors (cream #FBF8F3, ink #1B0A0F, orange accent #E4572E).',
    })
    expect(r).toEqual({ ok: true, reasons: [] })
  })
})

describe('validatePost — asset rule and hashtags', () => {
  it('requires asset_note when an image or footage is referenced', () => {
    const r = validatePost({ ...base, asset_note: null })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('missing:asset_note')
  })

  it('requires asset_note for a visual format even if copy is text-only', () => {
    const r = validatePost({ channel: 'tiktok', format: 'reel', caption: 'Countdown', hashtags: [], asset_note: null })
    expect(r.reasons).toContain('missing:asset_note')
  })

  it('does not require asset_note for a plain email with no visual reference', () => {
    const r = validatePost({ channel: 'email', format: 'email', caption: 'A note to parents.', hashtags: [], asset_note: null })
    expect(r.ok).toBe(true)
  })

  it('caps Instagram hashtags at 5', () => {
    const r = validatePost({ ...base, hashtags: ['#a', '#b', '#c', '#d', '#e', '#f'] })
    expect(r.reasons).toContain('hashtags:over_5_instagram')
  })

  it('does not cap hashtags on tiktok', () => {
    const r = validatePost({ channel: 'tiktok', format: 'post', caption: 'hi', hashtags: ['#a', '#b', '#c', '#d', '#e', '#f'], asset_note: 'x' })
    expect(r.reasons).not.toContain('hashtags:over_5_instagram')
  })
})

describe('validatePost — AI-generated label', () => {
  it('flags an AI-generated post whose asset_note lacks the upload-label reminder', () => {
    const r = validatePost({ ...base, ai_generated: true, asset_note: 'AI background of a campus arch' })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('ai:missing_upload_label')
  })

  it('passes an AI-generated post that carries the upload-label reminder', () => {
    const r = validatePost({ ...base, ai_generated: true, asset_note: `AI background of a campus arch. ${AI_UPLOAD_LABEL}.` })
    expect(r.ok).toBe(true)
  })

  it('does not require the label when the post is not AI-generated', () => {
    expect(validatePost({ ...base, ai_generated: false }).ok).toBe(true)
  })
})

describe('generatedPostSchema — ai fields', () => {
  it('defaults ai_generated to false and leaves tool optional', () => {
    const p = generatedPostSchema.parse({ channel: 'instagram', format: 'post', week: 1, caption: 'hi' })
    expect(p.ai_generated).toBe(false)
    expect(p.tool ?? null).toBeNull()
  })
})

describe('checkOriginality', () => {
  const note = 'Ask graduating students where they would take their graduation photos around Blacksburg.'

  it('rejects a script sharing a 6-word run with a source note', () => {
    const r = checkOriginality('We ask graduating students where they would take photos.', [note])
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('originality:formula_overlap')
  })

  it('accepts an original script', () => {
    expect(checkOriginality('Five seniors react to the prettiest corners of campus.', [note]).ok).toBe(true)
  })

  it('accepts an empty script', () => {
    expect(checkOriginality(null, [note]).ok).toBe(true)
  })
})

describe('canApprove', () => {
  it('blocks a flagged post', () => {
    const r = canApprove({ flagged: 'forbidden:free', asset_note: null, consent_confirmed: false })
    expect(r.ok).toBe(false)
    expect(r.reason).toBe('flagged')
  })

  it('blocks when an asset is referenced but consent is not confirmed', () => {
    const r = canApprove({ flagged: null, asset_note: 'Campus photo', consent_confirmed: false })
    expect(r.ok).toBe(false)
    expect(r.reason).toBe('consent_required')
  })

  it('allows when consent is confirmed for the asset', () => {
    expect(canApprove({ flagged: null, asset_note: 'Campus photo', consent_confirmed: true }).ok).toBe(true)
  })

  it('allows when there is no asset and no flag', () => {
    expect(canApprove({ flagged: null, asset_note: null, consent_confirmed: false }).ok).toBe(true)
  })
})

describe('buildUtmUrl', () => {
  it('builds social params for instagram with the market as campaign', () => {
    const url = buildUtmUrl('https://www.gradsnap.app/', 'instagram', 'M1', 'abc')
    expect(url).toBe(
      'https://www.gradsnap.app/?utm_source=instagram&utm_medium=social&utm_campaign=M1&utm_content=abc'
    )
  })

  it('uses email medium for the email channel', () => {
    const url = buildUtmUrl('https://www.gradsnap.app', 'email', 'M3', 'xyz')
    expect(url).toContain('utm_source=email')
    expect(url).toContain('utm_medium=email')
    expect(url).toContain('utm_campaign=M3')
  })
})

describe('parseCalendarJson — mapping', () => {
  it('accepts a bare array and maps the `formula` alias to `formula_name`', () => {
    const json = JSON.stringify([
      { audience: 'seniors', channel: 'instagram', format: 'reel', week: 1, caption: 'hi', formula: 'Rate my pose', asset_note: 'x' },
    ])
    const r = parseCalendarJson(json)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.posts[0].formula_name).toBe('Rate my pose')
  })

  it('accepts the { posts: [ … ] } shape', () => {
    const r = parseCalendarJson(JSON.stringify({ posts: [{ channel: 'email', format: 'email', week: 2, caption: 'hey' }] }))
    expect(r.ok).toBe(true)
  })

  it('rejects malformed JSON', () => {
    expect(parseCalendarJson('{nope').ok).toBe(false)
  })

  it('rejects posts missing required fields', () => {
    expect(parseCalendarJson(JSON.stringify([{ channel: 'instagram', format: 'reel' }])).ok).toBe(false)
  })
})

describe('partitionNewPosts — idempotency', () => {
  const a = { scheduled_for: '2026-12-07', channel: 'instagram', format: 'carousel', caption: 'Hi' }
  const b = { scheduled_for: '2026-12-09', channel: 'instagram', format: 'reel', caption: 'Yo' }

  it('skips posts already present by date + channel + format + caption', () => {
    const { fresh, skipped } = partitionNewPosts([a, b], [a])
    expect(skipped).toBe(1)
    expect(fresh).toEqual([b])
  })

  it('dedupes repeats within the same batch', () => {
    const { fresh, skipped } = partitionNewPosts([a, a], [])
    expect(fresh).toHaveLength(1)
    expect(skipped).toBe(1)
  })
})

describe('validatePost — rejects content that breaks the brand rules', () => {
  it('rejects a #hokies hashtag as VT endorsement', () => {
    const r = validatePost({
      channel: 'instagram',
      format: 'carousel',
      caption: 'Grad photos in Blacksburg.',
      hashtags: ['#vtgrad', '#hokies'],
      asset_note: 'Own campus photo',
    })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:vt_endorsement')
  })
})

describe('generated schema', () => {
  it('accepts a valid post and defaults hashtags', () => {
    const parsed = generatedPostSchema.parse({
      channel: 'instagram',
      format: 'reel',
      week: 1,
      caption: 'hi',
    })
    expect(parsed.hashtags).toEqual([])
  })

  it('rejects an unknown channel', () => {
    expect(generatedPostSchema.safeParse({ channel: 'x', format: 'reel', week: 1, caption: 'hi' }).success).toBe(false)
  })

  it('rejects an empty calendar', () => {
    expect(generatedCalendarSchema.safeParse({ posts: [] }).success).toBe(false)
  })

  it('accepts an optional market and rejects an unknown one', () => {
    const ok = generatedPostSchema.safeParse({ channel: 'instagram', format: 'reel', week: 1, caption: 'hi', market: 'M5' })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.market).toBe('M5')
    expect(generatedPostSchema.safeParse({ channel: 'instagram', format: 'reel', week: 1, caption: 'hi', market: 'M9' }).success).toBe(false)
  })

  it('carries market through parseCalendarJson', () => {
    const r = parseCalendarJson(JSON.stringify([{ channel: 'instagram', format: 'post', week: 1, caption: 'hi', market: 'M2', asset_note: 'x' }]))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.posts[0].market).toBe('M2')
  })
})
