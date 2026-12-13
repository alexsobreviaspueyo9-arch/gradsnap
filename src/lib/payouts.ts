// Payout release. A no-op until PAYMENTS_ENABLED; the Stripe transfer is a
// deliberate TODO so the rest of the delivery flow works without any money code.
export async function releasePayout(bookingId: string): Promise<void> {
  if (process.env.PAYMENTS_ENABLED !== 'true') return
  // TODO(payments): create a Stripe transfer to the photographer's connected
  // account with source_transaction set to the original charge, then mark the
  // payout_ledger row 'paid' (paid_at, stripe_transfer_id) or 'failed'.
  // TODO(payments, policy v1): policy pays out 48h AFTER the session ends
  // (unless a problem report is open), not on delivery approval, which is what
  // currently calls this (api/cron/auto-approve). Realign the trigger when the
  // Stripe timing is built — see docs/payments.md "Dormant Stripe flow status".
  void bookingId
}
