import { describe, expect, it } from 'vitest'
import {
  validatePost,
  checkOriginality,
  buildUtmUrl,
  canApprove,
  generatedCalendarSchema,
  generatedPostSchema,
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
  it('builds social params for instagram', () => {
    const url = buildUtmUrl('https://www.gradsnap.app/', 'instagram', 'seniors', 'abc')
    expect(url).toBe(
      'https://www.gradsnap.app/?utm_source=instagram&utm_medium=social&utm_campaign=seniors&utm_content=abc'
    )
  })

  it('uses email medium for the email channel', () => {
    const url = buildUtmUrl('https://www.gradsnap.app', 'email', 'parents', 'xyz')
    expect(url).toContain('utm_source=email')
    expect(url).toContain('utm_medium=email')
    expect(url).toContain('utm_campaign=parents')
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
})
