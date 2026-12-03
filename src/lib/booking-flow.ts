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

// The slot state that the hold/book invariant turns on. The real guarantee is in
// SQL — hold_slot and book_held_slot both `select ... for update`, so concurrent
// calls are serialized and `is_booked` closes the slot. These pure mirrors let
// us test the invariant (no double booking) without a database.
export type SlotLock = { isBooked: boolean; heldBy: string | null; heldUntil: number | null }

// Can this client take a fresh hold? Mirrors hold_slot: a booked slot is closed,
// and an unexpired hold by someone else blocks it.
export function canHoldSlot(slot: SlotLock, clientId: string, now: number): boolean {
  if (slot.isBooked) return false
  if (slot.heldBy && slot.heldBy !== clientId && slot.heldUntil != null && slot.heldUntil > now) return false
  return true
}

// Can this client convert a hold into a booking? Mirrors book_held_slot: once the
// slot is booked it can never be booked again (the row lock serializes callers).
export function canClaimSlot(slot: SlotLock): boolean {
  return !slot.isBooked
}
