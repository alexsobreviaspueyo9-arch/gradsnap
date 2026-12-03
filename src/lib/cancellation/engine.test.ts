import { describe, expect, it } from 'vitest'
import { computeCancellation, canRescheduleFree, isLateCancellation, unrecoveredStripeFee } from './engine'

const NOW = new Date('2027-01-01T00:00:00Z')
const BOOKED_PAST = new Date('2026-12-01T00:00:00Z') // old enough to be out of grace
const PRICE = 200 // fee = $12 (6%), total = $212
const day = (d: number) => new Date(NOW.getTime() + d * 86_400_000)

function client(daysBefore: number, bookedAt = BOOKED_PAST) {
  return computeCancellation({ sessionStart: day(daysBefore), bookedAt, sessionPrice: PRICE }, 'client', NOW)
}
function photographer(daysBefore: number, emergency = false) {
  return computeCancellation({ sessionStart: day(daysBefore), bookedAt: BOOKED_PAST, sessionPrice: PRICE, emergency }, 'photographer', NOW)
}

describe('computeCancellation — client tiers', () => {
  it('>=14 days: full session refund, fee not refunded', () => {
    const r = client(15)
    expect(r.clientRefund).toEqual({ price: 200, fee: 0, total: 200 })
    expect(r.photographerKeeps).toBe(0)
    expect(r.bookingFeeRetained).toBe(12)
  })

  it('7-13 days: 75% session refund', () => {
    const r = client(10)
    expect(r.clientRefund.price).toBe(150)
    expect(r.photographerKeeps).toBe(50)
    expect(r.platformCommissionRetained).toBe(7.5)
  })

  it('72h-6 days: 50% session refund', () => {
    const r = client(5)
    expect(r.clientRefund.price).toBe(100)
    expect(r.photographerKeeps).toBe(100)
  })

  it('<72h: nothing refunded, late flag set', () => {
    const r = client(2)
    expect(r.clientRefund.total).toBe(0)
    expect(r.photographerKeeps).toBe(200)
    expect(r.flags.late).toBe(true)
  })

  it('grace window (within 24h of booking, session >=7 days away): everything back incl. fee', () => {
    const r = computeCancellation({ sessionStart: day(10), bookedAt: new Date(NOW.getTime() - 3_600_000), sessionPrice: PRICE }, 'client', NOW)
    expect(r.flags.grace).toBe(true)
    expect(r.clientRefund).toEqual({ price: 200, fee: 12, total: 212 })
    expect(r.bookingFeeRetained).toBe(0)
  })

  it('no-show: nothing refunded', () => {
    const r = computeCancellation({ sessionStart: day(2), bookedAt: BOOKED_PAST, sessionPrice: PRICE }, 'no_show', NOW)
    expect(r.clientRefund.total).toBe(0)
    expect(r.flags.noShow).toBe(true)
    expect(r.photographerPenalty).toBe(0)
  })
})

describe('computeCancellation — photographer cancels', () => {
  it('always refunds the client 100% including the fee', () => {
    const r = photographer(10)
    expect(r.clientRefund).toEqual({ price: 200, fee: 12, total: 212 })
    expect(r.photographerKeeps).toBe(0)
  })

  it('penalty tiers: $25 at 7-13d, $50 at <7d, $100 and pause at <72h', () => {
    expect(photographer(10).photographerPenalty).toBe(25)
    expect(photographer(5).photographerPenalty).toBe(50)
    const late = photographer(2)
    expect(late.photographerPenalty).toBe(100)
    expect(late.flags.listingPaused).toBe(true)
  })

  it('penalty floor = unrecovered Stripe fee when the tier penalty is $0', () => {
    const r = photographer(20) // tier penalty is $0 this far out
    expect(r.photographerPenalty).toBe(unrecoveredStripeFee(212))
    expect(r.photographerPenalty).toBeGreaterThan(0)
  })

  it('emergency exemption: no penalty, no pause', () => {
    const r = photographer(2, true)
    expect(r.photographerPenalty).toBe(0)
    expect(r.flags.emergencyExempt).toBe(true)
    expect(r.flags.listingPaused).toBe(false)
  })
})

describe('reschedule and reliability helpers', () => {
  it('allows one free reschedule up to 7 days before', () => {
    expect(canRescheduleFree(day(10), NOW, 0)).toBe(true)
    expect(canRescheduleFree(day(5), NOW, 0)).toBe(false) // too close
    expect(canRescheduleFree(day(10), NOW, 1)).toBe(false) // already used
  })

  it('flags late cancellations for the reliability count', () => {
    expect(isLateCancellation(day(2), NOW)).toBe(true)
    expect(isLateCancellation(day(5), NOW)).toBe(false)
  })
})
