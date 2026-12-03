// Cancellation engine (policy draft v1). Pure and string-free; dormant until
// PAYMENTS_ENABLED. Composes the existing tier/grace/penalty rules
// (cancellation-policy.ts) and the money split (fees.ts) into the single
// breakdown the cancel actions store and the UI shows. All numbers live in
// cancellation-policy.ts and fees.ts — none are repeated here.

import { feeBreakdown } from '@/lib/fees'
import {
  refundFor,
  refundAmounts,
  photographerPenalty,
  COMMISSION_ON_KEEP,
  STRIPE_FEE_RATE,
  STRIPE_FEE_FIXED,
  LATE_CANCEL_HOURS,
  RESCHEDULE_FREE_DAYS,
  MAX_FREE_RESCHEDULES,
  type Canceller,
} from '@/lib/cancellation-policy'

const HOUR_MS = 3_600_000
const round2 = (n: number): number => Math.round(n * 100) / 100

export type CancellationInput = {
  sessionStart: Date
  bookedAt: Date
  sessionPrice: number // dollars
  chargedAmount?: number // what the client actually paid; defaults to price + fee
  emergency?: boolean // admin-set: documented emergency or official severe weather
}

export type CancellationBreakdown = {
  clientRefund: { price: number; fee: number; total: number }
  photographerKeeps: number
  platformCommissionRetained: number
  bookingFeeRetained: number
  photographerPenalty: number
  flags: {
    reason: 'photographer_cancelled' | 'grace' | 'tier' | 'late' | 'no_show'
    grace: boolean
    late: boolean
    noShow: boolean
    emergencyExempt: boolean
    listingPaused: boolean
  }
}

// Stripe's processing fee on the payment being refunded (not returned by Stripe).
export function unrecoveredStripeFee(chargedAmount: number): number {
  return round2(chargedAmount * STRIPE_FEE_RATE + STRIPE_FEE_FIXED)
}

function hoursBefore(sessionStart: Date, now: Date): number {
  return (sessionStart.getTime() - now.getTime()) / HOUR_MS
}

export function computeCancellation(input: CancellationInput, cancelledBy: Canceller, now: Date): CancellationBreakdown {
  const breakdown = feeBreakdown(input.sessionPrice)
  const refund = refundFor(input.sessionStart, now, cancelledBy, input.bookedAt)
  const amounts = refundAmounts(breakdown, refund)

  const hrs = hoursBefore(input.sessionStart, now)
  const charged = input.chargedAmount ?? breakdown.total
  const isLate = cancelledBy === 'no_show' || hrs < LATE_CANCEL_HOURS

  // Only a photographer cancellation carries a penalty; an emergency exempts it;
  // otherwise it's floored at the unrecovered Stripe fee.
  let penalty = 0
  const emergencyExempt = cancelledBy === 'photographer' && Boolean(input.emergency)
  if (cancelledBy === 'photographer' && !input.emergency) {
    penalty = Math.max(photographerPenalty(input.sessionStart, now), unrecoveredStripeFee(charged))
  }

  return {
    clientRefund: { price: amounts.sessionRefund, fee: amounts.feeRefund, total: amounts.clientRefund },
    photographerKeeps: amounts.photographerKeeps,
    platformCommissionRetained: round2(amounts.photographerKeeps * COMMISSION_ON_KEEP),
    bookingFeeRetained: amounts.gradsnapKeeps,
    photographerPenalty: penalty,
    flags: {
      reason: refund.reason,
      grace: refund.reason === 'grace',
      late: isLate,
      noShow: cancelledBy === 'no_show',
      emergencyExempt,
      listingPaused: cancelledBy === 'photographer' && !input.emergency && hrs < LATE_CANCEL_HOURS,
    },
  }
}

// One free reschedule, only RESCHEDULE_FREE_DAYS before the session; otherwise
// the client must cancel (refund tiers apply) and book again.
export function canRescheduleFree(sessionStart: Date, now: Date, reschedulesUsed: number): boolean {
  return reschedulesUsed < MAX_FREE_RESCHEDULES && hoursBefore(sessionStart, now) >= RESCHEDULE_FREE_DAYS * 24
}

// A cancellation inside the late window counts toward the reliability/pause rule.
export function isLateCancellation(sessionStart: Date, now: Date): boolean {
  return hoursBefore(sessionStart, now) < LATE_CANCEL_HOURS
}
