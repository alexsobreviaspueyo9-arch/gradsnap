import { describe, it, expect } from 'vitest'
import { shouldAutoApprove, needsReminder, isPastReviewDeadline } from './delivery-maintenance'

const NOW = new Date('2026-04-01T12:00:00Z')

describe('shouldAutoApprove', () => {
  it('approves a submitted delivery past its review deadline', () => {
    expect(shouldAutoApprove('submitted', '2026-03-31T12:00:00Z', NOW)).toBe(true)
  })
  it('does not approve before the deadline', () => {
    expect(shouldAutoApprove('submitted', '2026-04-02T12:00:00Z', NOW)).toBe(false)
  })
  it('only applies to submitted deliveries', () => {
    expect(shouldAutoApprove('approved', '2026-03-01T00:00:00Z', NOW)).toBe(false)
    expect(shouldAutoApprove('awaiting_photos', null, NOW)).toBe(false)
  })
  it('null deadline never approves', () => {
    expect(isPastReviewDeadline(null, NOW)).toBe(false)
  })
})

describe('needsReminder', () => {
  const ended4DaysAgo = '2026-03-28T12:00:00Z'
  const ended1DayAgo = '2026-03-31T12:00:00Z'

  it('reminds when awaiting photos and the session ended >3 days ago', () => {
    expect(needsReminder('awaiting_photos', ended4DaysAgo, NOW, false)).toBe(true)
  })
  it('is idempotent: no reminder if already reminded', () => {
    expect(needsReminder('awaiting_photos', ended4DaysAgo, NOW, true)).toBe(false)
  })
  it('no reminder before 3 days', () => {
    expect(needsReminder('awaiting_photos', ended1DayAgo, NOW, false)).toBe(false)
  })
  it('no reminder once photos are submitted/approved', () => {
    expect(needsReminder('submitted', ended4DaysAgo, NOW, false)).toBe(false)
    expect(needsReminder('approved', ended4DaysAgo, NOW, false)).toBe(false)
  })
})
