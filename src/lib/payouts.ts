// Payout release. A no-op until PAYMENTS_ENABLED; the Stripe transfer is a
// deliberate TODO so the rest of the delivery flow works without any money code.
export async function releasePayout(bookingId: string): Promise<void> {
  if (process.env.PAYMENTS_ENABLED !== 'true') return
  // TODO(payments): create a Stripe transfer to the photographer's connected
  // account with source_transaction set to the original charge, then mark the
  // payout_ledger row 'paid' (paid_at, stripe_transfer_id) or 'failed'.
  void bookingId
}
