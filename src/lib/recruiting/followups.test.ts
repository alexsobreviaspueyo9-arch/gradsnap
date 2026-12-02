import { describe, expect, it } from 'vitest'
import { FOLLOWUP_AFTER_DAYS, followUpDecision, MAX_FOLLOWUPS } from './followups'

const daysAgo = (n: number): string => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString()

describe('followUpDecision', () => {
  it('does nothing when the lead replied', () => {
    expect(followUpDecision({ replied: true, closed: false, sent: [{ follow_up_number: 0, sent_at: daysAgo(10) }] })).toEqual({ action: 'none' })
  })

  it('does nothing before the 5-day mark', () => {
    expect(followUpDecision({ replied: false, closed: false, sent: [{ follow_up_number: 0, sent_at: daysAgo(FOLLOWUP_AFTER_DAYS - 1) }] })).toEqual({ action: 'none' })
  })

  it('creates the first follow-up after 5 days with no reply', () => {
    expect(followUpDecision({ replied: false, closed: false, sent: [{ follow_up_number: 0, sent_at: daysAgo(FOLLOWUP_AFTER_DAYS) }] })).toEqual({ action: 'followup', number: 1 })
  })

  it('creates the second follow-up after the first', () => {
    expect(
      followUpDecision({
        replied: false,
        closed: false,
        sent: [
          { follow_up_number: 0, sent_at: daysAgo(20) },
          { follow_up_number: 1, sent_at: daysAgo(6) },
        ],
      })
    ).toEqual({ action: 'followup', number: 2 })
  })

  it('closes the lead after the max follow-ups go unanswered', () => {
    expect(
      followUpDecision({
        replied: false,
        closed: false,
        sent: [{ follow_up_number: MAX_FOLLOWUPS, sent_at: daysAgo(6) }],
      })
    ).toEqual({ action: 'close' })
  })

  it('does nothing when nothing has been sent', () => {
    expect(followUpDecision({ replied: false, closed: false, sent: [] })).toEqual({ action: 'none' })
  })
})
