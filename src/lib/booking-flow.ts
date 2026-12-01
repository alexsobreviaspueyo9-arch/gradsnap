// Decide how "Reserve" behaves. Stripe is dormant until PAYMENTS_ENABLED; a
// dev-only simulator runs the whole post-booking flow without Stripe. The
// simulator is NEVER allowed in production.
export type PaymentMode = 'checkout' | 'simulate' | 'disabled'

export function paymentMode(opts: {
  paymentsEnabled: boolean
  simulate: boolean
  isProduction: boolean
}): PaymentMode {
  if (opts.paymentsEnabled) return 'checkout'
  if (opts.simulate && !opts.isProduction) return 'simulate'
  return 'disabled'
}

// Webhook / post-booking idempotency: a booking whose auto chat message already
// exists has been fully processed, so re-running must do nothing.
export function postBookingDone(existingAutoMessages: number): boolean {
  return existingAutoMessages > 0
}
