import { describe, it, expect } from 'vitest'
import { matchesKeyword, decideDm, validateDmText, renderDmText } from './dm'

describe('matchesKeyword', () => {
  it('matches case-insensitively', () => {
    expect(matchesKeyword('I want the WAITLIST please', 'waitlist')).toBe(true)
    expect(matchesKeyword('add me to the waitlist!', 'WAITLIST')).toBe(true)
  })

  it('matches whole words only', () => {
    expect(matchesKeyword('already waitlisted here', 'waitlist')).toBe(false)
    expect(matchesKeyword('prewaitlist', 'waitlist')).toBe(false)
    expect(matchesKeyword('WAITLIST', 'waitlist')).toBe(true)
  })

  it('tolerates surrounding punctuation and emoji', () => {
    expect(matchesKeyword('"waitlist" 🙏', 'waitlist')).toBe(true)
    expect(matchesKeyword('waitlist?', 'waitlist')).toBe(true)
  })

  it('is false for empty input', () => {
    expect(matchesKeyword('', 'waitlist')).toBe(false)
    expect(matchesKeyword('waitlist', '')).toBe(false)
  })
})

describe('decideDm', () => {
  const base = { matched: true, alreadyLogged: false, killSwitch: false, sentToday: 0, dailyCap: 50 }

  it('sends when everything passes', () => {
    expect(decideDm(base)).toBe('send')
  })

  it('skips when the keyword did not match', () => {
    expect(decideDm({ ...base, matched: false })).toBe('skip_no_match')
  })

  it('is idempotent by comment_id (already logged)', () => {
    expect(decideDm({ ...base, alreadyLogged: true })).toBe('skip_duplicate')
  })

  it('respects the kill switch', () => {
    expect(decideDm({ ...base, killSwitch: true })).toBe('skip_killed')
  })

  it('caps at the daily limit', () => {
    expect(decideDm({ ...base, sentToday: 50, dailyCap: 50 })).toBe('capped')
    expect(decideDm({ ...base, sentToday: 49, dailyCap: 50 })).toBe('send')
  })
})

describe('validateDmText', () => {
  it('blocks a DM that says "free"', () => {
    const v = validateDmText('Book a free session now!')
    expect(v.ok).toBe(false)
    expect(v.reasons).toContain('forbidden:free')
  })

  it('blocks invented demand numbers', () => {
    expect(validateDmText('join 500 students today').ok).toBe(false)
  })

  it('accepts clean text with the waitlist placeholder', () => {
    expect(validateDmText('Thanks! Waitlist: {waitlist_url}.').ok).toBe(true)
  })

  it('rejects empty text', () => {
    expect(validateDmText('   ').ok).toBe(false)
  })
})

describe('renderDmText', () => {
  it('substitutes the waitlist url only', () => {
    expect(renderDmText('go to {waitlist_url} now', 'https://gradsnap.app/waitlist')).toBe(
      'go to https://gradsnap.app/waitlist now'
    )
  })
})
