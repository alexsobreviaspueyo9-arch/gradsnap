import { describe, it, expect } from 'vitest'
import * as policy from './policy'

// Pins every number to docs/policy/deposit-cancellation-policy-v1.md (§ refs).
// If the policy changes, change policy.ts and these expectations together.
describe('policy numbers match the deposit & cancellation policy v1', () => {
  it('§2 price and payments', () => {
    expect(policy.CLIENT_FEE_RATE).toBe(0.06)
    expect(policy.CLIENT_FEE_MINIMUM).toBe(6)
    expect(policy.COMMISSION_RATE).toEqual({ gradsnap: 0.15, own: 0 })
    expect(policy.DEPOSIT_RATE).toBe(0.5)
    expect(policy.BALANCE_CHARGE_HOURS_BEFORE).toBe(72)
    expect(policy.PAYOUT_HOURS_AFTER).toBe(48)
    expect(policy.BALANCE_FIX_GRACE_HOURS).toBe(24)
  })

  it('§3 client cancellation tiers (price refunded)', () => {
    expect(policy.CLIENT_REFUND_TIERS).toEqual([
      { minHoursBefore: 14 * 24, rate: 1 },
      { minHoursBefore: 7 * 24, rate: 0.75 },
      { minHoursBefore: 72, rate: 0.5 },
    ])
    expect(policy.LATE_REFUND_RATE).toBe(0)
    expect(policy.GRACE_HOURS).toBe(24)
    expect(policy.GRACE_MIN_HOURS_BEFORE).toBe(7 * 24)
  })

  it('§7 photographer cancellation penalties', () => {
    expect(policy.PHOTOGRAPHER_PENALTIES).toEqual([
      { minHoursBefore: 14 * 24, amount: 0 },
      { minHoursBefore: 7 * 24, amount: 25 },
      { minHoursBefore: 72, amount: 50 },
    ])
    expect(policy.PHOTOGRAPHER_LATE_PENALTY).toBe(100)
    expect(policy.LATE_CANCEL_HOURS).toBe(72)
    expect(policy.LATE_CANCEL_PAUSE_THRESHOLD).toBe(3)
    expect(policy.REBOOK_PRICE_DIFFERENCE_CAP).toBe(50)
    expect(policy.CLIENT_CANCELLATION_CREDIT).toBe(25)
  })

  it('§4 rescheduling and §5 weather', () => {
    expect(policy.RESCHEDULE_FREE_DAYS).toBe(7)
    expect(policy.MAX_FREE_RESCHEDULES).toBe(1)
    expect(policy.WEATHER_RESCHEDULE_WINDOW_DAYS).toBe(30)
  })

  it('§6 lateness and no-show', () => {
    expect(policy.CLIENT_NO_SHOW_MINUTES).toBe(30)
    expect(policy.PHOTOGRAPHER_GRACE_MINUTES).toBe(15)
    expect(policy.PHOTOGRAPHER_LATE_CANCEL_MINUTES).toBe(30)
  })

  it('§8 delivery, problems and disputes (reference only)', () => {
    expect(policy.DELIVERY_DEADLINE_DAYS).toBe(10)
    expect(policy.DELIVERY_DEADLINE_GRADUATION_DAYS).toBe(7)
    expect(policy.LATE_DELIVERY_PENALTY_PER_WEEK).toBe(0.1)
    expect(policy.LATE_DELIVERY_PENALTY_MAX).toBe(0.5)
    expect(policy.PROBLEM_REPORT_HOURS).toBe(48)
    expect(policy.DISPUTE_DECISION_BUSINESS_DAYS).toBe(5)
  })
})
