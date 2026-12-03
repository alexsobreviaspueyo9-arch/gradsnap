import { describe, expect, it } from 'vitest'
import { validateSlides, slideFileName, captionWithHashtags, isStaticFormat } from './design'

describe('validateSlides', () => {
  it('blocks a forbidden claim in the slide text', () => {
    const r = validateSlides([{ headline: 'Book a free session', sub: 'Today only' }])
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:free')
  })

  it('blocks invented demand numbers', () => {
    const r = validateSlides([{ headline: 'Grad photos', sub: 'Over 200 seniors booked' }])
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:demand_numbers')
  })

  it('passes clean slide copy', () => {
    const r = validateSlides([
      { headline: 'Graduation photos', sub: 'At your favorite campus spot' },
      { headline: 'Pick your spot', sub: '' },
    ])
    expect(r.ok).toBe(true)
    expect(r.reasons).toEqual([])
  })
})

describe('slideFileName', () => {
  it('names files by date, format and 1-based padded index', () => {
    expect(slideFileName('2026-12-07', 'carousel', 0)).toBe('2026-12-07_carousel_01.png')
    expect(slideFileName('2026-12-07', 'story', 9)).toBe('2026-12-07_story_10.png')
  })

  it('falls back to "undated" when there is no date', () => {
    expect(slideFileName(null, 'post', 0)).toBe('undated_post_01.png')
  })
})

describe('captionWithHashtags', () => {
  it('joins caption and hashtags with a blank line', () => {
    expect(captionWithHashtags('Plan your grad photos.', ['#vtgrad', '#gradphotos'])).toBe(
      'Plan your grad photos.\n\n#vtgrad #gradphotos'
    )
  })

  it('omits the blank line when one part is empty', () => {
    expect(captionWithHashtags('Just a caption.', [])).toBe('Just a caption.')
    expect(captionWithHashtags(null, ['#a', '#b'])).toBe('#a #b')
  })
})

describe('isStaticFormat', () => {
  it('is true for carousel, post, story and false for reel/email', () => {
    expect(isStaticFormat('carousel')).toBe(true)
    expect(isStaticFormat('post')).toBe(true)
    expect(isStaticFormat('story')).toBe(true)
    expect(isStaticFormat('reel')).toBe(false)
    expect(isStaticFormat('email')).toBe(false)
  })
})
