import { getStripe } from '@/lib/stripe'
import { clientFee } from '@/lib/fees'

// Dormant until PAYMENTS_ENABLED. Separate charges and transfers: the client is
// charged on the platform now; the photographer is paid out later. Metadata ties
// the session back to the slot for the webhook.
export async function createBookingCheckout(params: {
  slotId: string
  clientId: string
  photographerId: string
  occurrenceStart: string | null
  sessionPrice: number
  photographerName: string
  successUrl: string
  cancelUrl: string
}): Promise<string | null> {
  const stripe = getStripe()
  // TODO(payments, policy v1): this charges the FULL price at booking (old
  // full-capture flow). Policy is 50% deposit + full fee at booking with the
  // card saved, full only if <72h ahead. Deferred with the rest of the Stripe
  // timing (see docs/payments.md "Dormant Stripe flow status"). Also duplicates
  // the deposit path in app/dashboard/client/photographers/[id]/actions.ts —
  // collapse to one flow when payments are built.
  const totalCents = Math.round((params.sessionPrice + clientFee(params.sessionPrice)) * 100)
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: totalCents,
          product_data: { name: `${params.photographerName} photography session` },
        },
      },
    ],
    metadata: {
      slot_id: params.slotId,
      client_id: params.clientId,
      photographer_id: params.photographerId,
      occurrence_start: params.occurrenceStart ?? '',
    },
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
  })
  return session.url
}
