import { describe, it, expect } from 'vitest'
import { getSetupProgress, type SetupInput } from './photographer-setup'

const EMPTY: SetupInput = {
  displayName: null,
  avatarUrl: null,
  city: null,
  specialty: null,
  bio: null,
  openSlotCount: 0,
  hasWeeklyAvailability: false,
  basePrice: null,
  packageCount: 0,
  hourlyRateCents: null,
  photoCount: 0,
  hasPayoutAccount: false,
}

const FULL: SetupInput = {
  displayName: 'Ada',
  avatarUrl: 'a.jpg',
  city: 'Blacksburg',
  specialty: 'portrait',
  bio: 'Hi there',
  openSlotCount: 2,
  hasWeeklyAvailability: false,
  basePrice: 150,
  packageCount: 0,
  hourlyRateCents: 15000,
  photoCount: 3,
  hasPayoutAccount: false,
}

describe('getSetupProgress', () => {
  it('is 0% and incomplete with nothing filled (payments off)', () => {
    const p = getSetupProgress(EMPTY, false)
    expect(p.percent).toBe(0)
    expect(p.complete).toBe(false)
    expect(p.totalCount).toBe(8) // payout not counted when payments off
    expect(p.firstPending?.key).toBe('name')
  })

  it('does NOT count the payout step toward completion when payments are off', () => {
    // Every non-payout step done, payout NOT done.
    const p = getSetupProgress(FULL, false)
    expect(p.percent).toBe(100)
    expect(p.complete).toBe(true)
    const payout = p.steps.find((s) => s.key === 'payout')!
    expect(payout.counts).toBe(false)
    expect(payout.recommended).toBe(true)
  })

  it('DOES count the payout step when payments are on', () => {
    const p = getSetupProgress(FULL, true) // payout still not connected
    expect(p.totalCount).toBe(9)
    expect(p.complete).toBe(false)
    expect(p.firstPending?.key).toBe('payout')
    expect(p.percent).toBe(Math.round((8 / 9) * 100))
  })

  it('pricing is done when the hourly rate is set; availability via weekly slots', () => {
    const p = getSetupProgress(
      { ...EMPTY, hourlyRateCents: 12000, openSlotCount: 0, hasWeeklyAvailability: true },
      false
    )
    expect(p.steps.find((s) => s.key === 'pricing')!.done).toBe(true)
    expect(p.steps.find((s) => s.key === 'availability')!.done).toBe(true)
    // A base price without an hourly rate no longer satisfies pricing.
    expect(getSetupProgress({ ...EMPTY, basePrice: 150 }, false).steps.find((s) => s.key === 'pricing')!.done).toBe(false)
  })

  it('needs 3 portfolio photos', () => {
    expect(getSetupProgress({ ...FULL, photoCount: 2 }, false).complete).toBe(false)
    expect(getSetupProgress({ ...FULL, photoCount: 3 }, false).complete).toBe(true)
  })

  // Earnings page locks on !complete; booking (book_slot) rejects on the same
  // signal (enforced in SQL via is_setup_complete, which mirrors these steps).
  it('earnings lock / booking gate follows completeness', () => {
    expect(getSetupProgress(EMPTY, false).complete).toBe(false) // locked, not bookable
    expect(getSetupProgress(FULL, false).complete).toBe(true) // unlocked, bookable
  })
})
