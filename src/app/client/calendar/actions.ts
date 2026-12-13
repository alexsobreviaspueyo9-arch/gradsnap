'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { paymentMode } from '@/lib/booking-flow'
import { runPostBooking } from '@/lib/post-booking'
import { createBookingCheckout } from '@/lib/stripe-checkout'
import { sessionPriceFor } from '@/lib/fees'
import { SITE_URL } from '@/lib/site'

type ReserveResult = { error: string } | { ok: true; redirectUrl: string }

// Reserve a slot. Three modes: real Stripe checkout (payments live), a dev-only
// simulator that runs the whole flow without Stripe, or disabled (no hold, no
// session) while payments are off.
export async function reserveSession(
  slotId: string,
  occurrenceStart: string | null = null
): Promise<ReserveResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const mode = paymentMode({
    paymentsEnabled: process.env.PAYMENTS_ENABLED === 'true',
    simulate: process.env.GRADSNAP_SIMULATE_PAYMENT === 'true',
    isProduction: process.env.NODE_ENV === 'production',
  })

  if (mode === 'disabled') {
    return { error: 'Payments open soon. Reserving will be available then.' }
  }

  // Hold the slot (re-validates it's open + the photographer is bookable).
  const { error: holdError } = await supabase.rpc('hold_slot', { p_slot_id: slotId })
  if (holdError) return { error: holdError.message }

  if (mode === 'simulate') {
    // Dev only: skip Stripe, book immediately and run post-booking.
    const service = createServiceClient()
    const { data: bookingId, error } = await service.rpc('book_held_slot', {
      p_slot_id: slotId,
      p_client_id: user.id,
      p_ref_code: null,
      p_occurrence_start: occurrenceStart,
    })
    if (error || !bookingId) return { error: error?.message ?? 'Could not complete the booking.' }
    await runPostBooking(bookingId)
    return { ok: true, redirectUrl: `/client/calendar?booked=${slotId}` }
  }

  // mode === 'checkout': real Stripe.
  const { data: slot } = await supabase
    .from('availability_slots')
    .select('photographer_id, start_time, end_time')
    .eq('id', slotId)
    .single()
  if (!slot) return { error: 'This slot no longer exists.' }
  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('display_name, base_price, hourly_rate_cents')
    .eq('id', slot.photographer_id)
    .single()
  const durationHours =
    (Number(slot.end_time.slice(0, 2)) * 60 + Number(slot.end_time.slice(3, 5)) -
      Number(slot.start_time.slice(0, 2)) * 60 - Number(slot.start_time.slice(3, 5))) / 60
  const sessionPrice = pp?.hourly_rate_cents != null
    ? sessionPriceFor(pp.hourly_rate_cents, durationHours)
    : pp?.base_price ?? 0
  // TODO(payments, policy v1): createBookingCheckout is the old full-capture
  // path and duplicates the deposit flow used by use-book-slot. Collapse to one
  // policy-aligned flow when payments are built — see docs/payments.md.
  const url = await createBookingCheckout({
    slotId,
    clientId: user.id,
    photographerId: slot.photographer_id,
    occurrenceStart,
    sessionPrice,
    photographerName: pp?.display_name ?? 'Photographer',
    successUrl: `${SITE_URL}/client/calendar?booked=${slotId}`,
    cancelUrl: `${SITE_URL}/client/calendar`,
  })
  if (!url) return { error: 'Could not start checkout. Please try again.' }
  return { ok: true, redirectUrl: url }
}
