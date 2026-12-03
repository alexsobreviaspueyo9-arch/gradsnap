import { describe, expect, it } from 'vitest'
import { validateDraft } from './facts'

// A draft that satisfies all three required parts and makes no forbidden claim.
const GOOD =
  'Hi Sam, GradSnap is a marketplace where Virginia Tech grads book local graduation photographers. ' +
  'Without us you reach grads only through your own marketing; with GradSnap you get one more listing aimed at VT grads, on top of everything you already do. ' +
  'Could I grab 10 minutes this week to show you how it works?'

describe('validateDraft', () => {
  it('accepts a draft with what-it-is, a with/without comparison and an ask', () => {
    expect(validateDraft(GOOD)).toEqual({ ok: true, reasons: [] })
  })

  it('flags forbidden volume promises', () => {
    const r = validateDraft(GOOD + ' We guarantee more clients for you.')
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('forbidden:volume_promise')
  })

  it('flags demand numbers', () => {
    const r = validateDraft(GOOD.replace('one more listing', '50 bookings'))
    expect(r.reasons).toContain('forbidden:demand_numbers')
  })

  it('flags the word free and 0% commission', () => {
    expect(validateDraft(GOOD + ' Join free today.').reasons).toContain('forbidden:free')
    expect(validateDraft(GOOD + ' We charge 0% commission.').reasons).toContain('forbidden:zero_commission')
  })

  it('flags exclusivity claims', () => {
    expect(validateDraft(GOOD + ' Be exclusive to us.').reasons).toContain('forbidden:exclusivity')
  })

  it('requires what GradSnap is', () => {
    expect(validateDraft('Without ads you reach few; with one more channel you reach more. Open to a chat?').reasons).toContain(
      'missing:what_gradsnap_is'
    )
  })

  it('requires a with-vs-without comparison', () => {
    const noCompare = 'GradSnap is a marketplace for Virginia Tech graduation photographers. Could I grab 10 minutes?'
    expect(validateDraft(noCompare).reasons).toContain('missing:with_vs_without')
  })

  it('requires one small ask', () => {
    const noAsk =
      'GradSnap is a marketplace where Virginia Tech grads book photographers. Without us you rely on your own marketing; with GradSnap you get one more channel on top.'
    expect(validateDraft(noAsk).reasons).toContain('missing:ask')
  })
})
