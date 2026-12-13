// Single source of every money / deposit / cancellation number.
//
// Source of truth: docs/policy/deposit-cancellation-policy-v1.md (draft v1,
// 2026-11-17). Section references (§) below point into it. If any doc, code or
// copy disagrees with the policy, the policy wins — change it here, not inline.
//
// Pure data only: no logic. The maths lives in lib/fees.ts and
// lib/cancellation-policy.ts, which re-export these so existing imports keep
// working. Everything is dormant until PAYMENTS_ENABLED=true.
//
// All amounts are US dollars; rates are fractions (0.06 = 6%); "hours before"
// means hours before the session start.

const DAY_HOURS = 24

// --- §2 Price and payments -------------------------------------------------

// Client pays the session price plus this booking fee (whichever is larger).
export const CLIENT_FEE_RATE = 0.06
export const CLIENT_FEE_MINIMUM = 6

// Commission GradSnap takes from the session price, by how the client arrived.
// A photographer's own referral is free; GradSnap-sourced bookings are 15%.
export const COMMISSION_RATE = { gradsnap: 0.15, own: 0 } as const

// At booking the client pays this share of the session price plus the whole
// fee; the rest is charged automatically this many hours before the session.
// The photographer is paid this many hours after the session ends.
export const DEPOSIT_RATE = 0.5
export const BALANCE_CHARGE_HOURS_BEFORE = 72
export const PAYOUT_HOURS_AFTER = 48

// If the balance charge fails, the client has this long to fix it before the
// booking is treated as an under-72h cancellation.
export const BALANCE_FIX_GRACE_HOURS = 24

// --- §3 Client cancellation ------------------------------------------------

// Share of the session price refunded, by how far ahead the client cancels.
// The fee is not refunded except in the grace window or on a photographer
// cancel. Anything later than the last tier refunds LATE_REFUND_RATE.
export const CLIENT_REFUND_TIERS = [
  { minHoursBefore: 14 * DAY_HOURS, rate: 1 }, // 14+ days
  { minHoursBefore: 7 * DAY_HOURS, rate: 0.75 }, // 7-13 days
  { minHoursBefore: 72, rate: 0.5 }, // 72h-6 days (the deposit)
] as const
export const LATE_REFUND_RATE = 0 // under 72h or no-show

// Cancel within this long of booking, with the session still at least
// GRACE_MIN_HOURS_BEFORE away: full refund, fee included.
export const GRACE_HOURS = 24
export const GRACE_MIN_HOURS_BEFORE = 7 * DAY_HOURS

// --- §7 Photographer cancellation ------------------------------------------

// What the photographer pays for cancelling, in dollars, by how far ahead.
export const PHOTOGRAPHER_PENALTIES = [
  { minHoursBefore: 14 * DAY_HOURS, amount: 0 }, // 14+ days: none
  { minHoursBefore: 7 * DAY_HOURS, amount: 25 }, // 7-13 days
  { minHoursBefore: 72, amount: 50 }, // under 7 days
] as const
export const PHOTOGRAPHER_LATE_PENALTY = 100 // under 72h or no-show

// A cancel under this window is "late"; this many in one season -> suspension.
export const LATE_CANCEL_HOURS = 72
export const LATE_CANCEL_PAUSE_THRESHOLD = 3

// Reference only — not wired yet (see §10 open items below):
// GradSnap covers up to this much of a rebook price difference, funded by the
// penalty, and the affected client gets this credit.
export const REBOOK_PRICE_DIFFERENCE_CAP = 50
export const CLIENT_CANCELLATION_CREDIT = 25

// Stripe keeps its processing fee on refunds, so a photographer penalty is
// floored at the unrecovered fee. NOTE (§10, open): whether Stripe returns the
// fee on refunds is unconfirmed; these are estimates, and the "not returned"
// assumption is baked into the penalty floor until confirmed.
export const STRIPE_FEE_RATE = 0.029
export const STRIPE_FEE_FIXED = 0.3

// --- §4 Rescheduling -------------------------------------------------------

// One free reschedule, only this far ahead; later it's a cancel + new booking.
export const RESCHEDULE_FREE_DAYS = 7
export const MAX_FREE_RESCHEDULES = 1

// --- §5 Weather and emergencies --------------------------------------------

// A weather/emergency session may be moved once, free, within this many days.
export const WEATHER_RESCHEDULE_WINDOW_DAYS = 30

// --- §6 Lateness and no-show -----------------------------------------------

// Minutes a photographer waits before the client is a no-show; minutes of
// photographer lateness that let the client cancel for a full refund.
export const CLIENT_NO_SHOW_MINUTES = 30
export const PHOTOGRAPHER_GRACE_MINUTES = 15
export const PHOTOGRAPHER_LATE_CANCEL_MINUTES = 30

// --- §8 Delivery, problems and disputes ------------------------------------
// Reference only — enforcement deferred. The 48h problem-report window already
// lives in the deliveries migration; these record the rest of §8.

export const DELIVERY_DEADLINE_DAYS = 10
export const DELIVERY_DEADLINE_GRADUATION_DAYS = 7
export const LATE_DELIVERY_PENALTY_PER_WEEK = 0.1
export const LATE_DELIVERY_PENALTY_MAX = 0.5
export const PROBLEM_REPORT_HOURS = 48
export const DISPUTE_DECISION_BUSINESS_DAYS = 5

// --- §10 Open items (do not decide here) -----------------------------------
// Left open by the policy; recorded so nothing silently decides them:
// - Legal account holder for payments (nothing goes live until confirmed).
// - Whether Stripe returns processing fees on refunds (affects refund cost).
// - Whether stored credit / gift cards exist at all — this gates the
//   CLIENT_CANCELLATION_CREDIT above, which is why it is reference-only.
