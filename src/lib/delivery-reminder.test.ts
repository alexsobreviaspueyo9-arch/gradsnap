import { describe, it, expect } from 'vitest'
import { reminderStageDue, FOLLOWUP_AFTER_MS } from './delivery-reminder'

const T0 = new Date('2027-05-15T20:00:00Z')
const base = { sessionEnded: true, delivered: false, cancelled: false, firstSentAt: null, followupSent: false, now: T0 }

describe('reminderStageDue', () => {
  it('sends the first reminder once the session ended and nothing is sent', () => {
    expect(reminderStageDue(base)).toBe('first')
  })

  it('is idempotent: once the first is sent, it does not resend (run twice = one)', () => {
    // Simulate a second run right after the first was recorded.
    expect(reminderStageDue({ ...base, firstSentAt: T0 })).toBeNull()
  })

  it('sends a follow-up only 24h after the first, and only once', () => {
    const after24h = new Date(T0.getTime() + FOLLOWUP_AFTER_MS)
    expect(reminderStageDue({ ...base, firstSentAt: T0, now: after24h })).toBe('followup')
    // Already followed up -> no more.
    expect(reminderStageDue({ ...base, firstSentAt: T0, followupSent: true, now: after24h })).toBeNull()
    // Before 24h -> nothing.
    expect(reminderStageDue({ ...base, firstSentAt: T0, now: new Date(T0.getTime() + 1000) })).toBeNull()
  })

  it('stops after the photos are submitted/approved', () => {
    expect(reminderStageDue({ ...base, delivered: true })).toBeNull()
    expect(reminderStageDue({ ...base, firstSentAt: T0, delivered: true, now: new Date(T0.getTime() + FOLLOWUP_AFTER_MS) })).toBeNull()
  })

  it('does not remind before the session ends or when cancelled', () => {
    expect(reminderStageDue({ ...base, sessionEnded: false })).toBeNull()
    expect(reminderStageDue({ ...base, cancelled: true })).toBeNull()
  })
})
