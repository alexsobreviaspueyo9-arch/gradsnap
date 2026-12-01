import type Stripe from 'stripe'
import { NextResponse, type NextRequest } from 'next/server'
import { getStripe } from '@/lib/stripe'
import { createServiceClient } from '@/lib/supabase/service'
import { runPostBooking } from '@/lib/post-booking'

export const dynamic = 'force-dynamic'

// Dormant until PAYMENTS_ENABLED + Stripe keys are configured. Idempotent by
// Stripe event id: a replayed event does nothing. On a completed checkout the
// held slot is booked and post-booking runs; on an expired/cancelled one the
// hold is released.
export async function POST(request: NextRequest): Promise<NextResponse> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  const sig = request.headers.get('stripe-signature')
  if (!secret || !sig) return NextResponse.json({ error: 'Not configured' }, { status: 400 })

  const body = await request.text()
  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(body, sig, secret)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const supabase = createServiceClient()

  // Idempotency: claim the event id; a conflict means we already handled it.
  const { error: claimError } = await supabase
    .from('processed_stripe_events')
    .insert({ event_id: event.id })
  if (claimError) return NextResponse.json({ received: true, duplicate: true })

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const slotId = session.metadata?.slot_id
    const clientId = session.metadata?.client_id
    const occurrenceStart = session.metadata?.occurrence_start || null
    if (slotId && clientId) {
      const { data: bookingId } = await supabase.rpc('book_held_slot', {
        p_slot_id: slotId,
        p_client_id: clientId,
        p_ref_code: null,
        p_occurrence_start: occurrenceStart,
      })
      if (bookingId) await runPostBooking(bookingId)
    }
  } else if (event.type === 'checkout.session.expired') {
    const session = event.data.object as Stripe.Checkout.Session
    const slotId = session.metadata?.slot_id
    if (slotId) {
      await supabase
        .from('availability_slots')
        .update({ held_by: null, held_until: null })
        .eq('id', slotId)
    }
  }

  return NextResponse.json({ received: true })
}
