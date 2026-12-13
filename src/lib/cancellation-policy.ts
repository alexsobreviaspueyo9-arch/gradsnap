// Cancellation rules (dormant until PAYMENTS_ENABLED=true). Pure and
// string-free. Session start is an instant: build it with zonedDateTime()
// from lib/date.ts (slot dates are America/New_York wall clock).
// Every policy number comes from lib/policy.ts; this file is logic only.
import type { FeeBreakdown } from '@/lib/fees'
import {
  CLIENT_REFUND_TIERS,
  LATE_REFUND_RATE,
  GRACE_HOURS,
  GRACE_MIN_HOURS_BEFORE,
  PHOTOGRAPHER_PENALTIES,
  PHOTOGRAPHER_LATE_PENALTY,
  STRIPE_FEE_RATE,
  STRIPE_FEE_FIXED,
  RESCHEDULE_FREE_DAYS,
  MAX_FREE_RESCHEDULES,
  LATE_CANCEL_HOURS,
  LATE_CANCEL_PAUSE_THRESHOLD,
  COMMISSION_RATE,
} from '@/lib/policy'

// Re-exported so existing importers of '@/lib/cancellation-policy' keep working.
export {
  CLIENT_REFUND_TIERS,
  LATE_REFUND_RATE,
  GRACE_HOURS,
  GRACE_MIN_HOURS_BEFORE,
  PHOTOGRAPHER_PENALTIES,
  PHOTOGRAPHER_LATE_PENALTY,
  STRIPE_FEE_RATE,
  STRIPE_FEE_FIXED,
  RESCHEDULE_FREE_DAYS,
  MAX_FREE_RESCHEDULES,
  LATE_CANCEL_HOURS,
  LATE_CANCEL_PAUSE_THRESHOLD,
}

const HOUR_MS = 3_600_000

// Commission on what the photographer keeps (GradSnap bookings) — the same
// 15% as a GradSnap-sourced booking, kept as one number in policy.ts.
export const COMMISSION_ON_KEEP = COMMISSION_RATE.gradsnap

export type Canceller = 'client' | 'photographer' | 'no_show'

export type Refund = {
  sessionRate: number
  feeRefunded: boolean
  reason: 'photographer_cancelled' | 'grace' | 'tier' | 'late' | 'no_show'
}

function hoursBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / HOUR_MS
}

function inGrace(sessionStart: Date, now: Date, bookedAt: Date | undefined): boolean {
  if (!bookedAt) return false
  const sinceBooking = hoursBetween(bookedAt, now)
  return (
    sinceBooking >= 0 &&
    sinceBooking <= GRACE_HOURS &&
    hoursBetween(now, sessionStart) >= GRACE_MIN_HOURS_BEFORE
  )
}

export function refundFor(
  sessionStart: Date,
  now: Date,
  cancelledBy: Canceller,
  bookedAt?: Date
): Refund {
  if (cancelledBy === 'photographer') {
    return { sessionRate: 1, feeRefunded: true, reason: 'photographer_cancelled' }
  }
  if (cancelledBy === 'no_show') {
    return { sessionRate: LATE_REFUND_RATE, feeRefunded: false, reason: 'no_show' }
  }
  if (inGrace(sessionStart, now, bookedAt)) {
    return { sessionRate: 1, feeRefunded: true, reason: 'grace' }
  }
  const hoursBefore = hoursBetween(now, sessionStart)
  const tier = CLIENT_REFUND_TIERS.find((t) => hoursBefore >= t.minHoursBefore)
  return tier
    ? { sessionRate: tier.rate, feeRefunded: false, reason: 'tier' }
    : { sessionRate: LATE_REFUND_RATE, feeRefunded: false, reason: 'late' }
}

// Who ends up with what, in dollars (cents-exact).
export function refundAmounts(
  breakdown: FeeBreakdown,
  refund: Refund
): { sessionRefund: number; feeRefund: number; clientRefund: number; photographerKeeps: number; gradsnapKeeps: number } {
  const price = Math.round(breakdown.sessionPrice * 100)
  const fee = Math.round(breakdown.clientFee * 100)
  const sessionRefund = Math.round(price * refund.sessionRate)
  const feeRefund = refund.feeRefunded ? fee : 0
  return {
    sessionRefund: sessionRefund / 100,
    feeRefund: feeRefund / 100,
    clientRefund: (sessionRefund + feeRefund) / 100,
    photographerKeeps: (price - sessionRefund) / 100,
    gradsnapKeeps: (fee - feeRefund) / 100,
  }
}

export function photographerPenalty(sessionStart: Date, now: Date, noShow = false): number {
  if (noShow) return PHOTOGRAPHER_LATE_PENALTY
  const hoursBefore = hoursBetween(now, sessionStart)
  const tier = PHOTOGRAPHER_PENALTIES.find((t) => hoursBefore >= t.minHoursBefore)
  return tier ? tier.amount : PHOTOGRAPHER_LATE_PENALTY
}

// Last moment a client can cancel and get the whole session price back:
// 14 days before, or the end of the 24h grace if that is later. Null when
// neither applies (booked less than 14 days ahead and not grace-eligible).
export function freeCancellationDeadline(sessionStart: Date, bookedAt: Date): Date | null {
  const tierEnd = new Date(sessionStart.getTime() - CLIENT_REFUND_TIERS[0].minHoursBefore * HOUR_MS)
  const graceEnd = new Date(
    Math.min(
      bookedAt.getTime() + GRACE_HOURS * HOUR_MS,
      sessionStart.getTime() - GRACE_MIN_HOURS_BEFORE * HOUR_MS
    )
  )
  const candidates = [tierEnd, graceEnd].filter((d) => d.getTime() >= bookedAt.getTime())
  if (candidates.length === 0) return null
  return new Date(Math.max(...candidates.map((d) => d.getTime())))
}
