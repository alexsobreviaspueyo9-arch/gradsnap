'use server'

import { after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { sendBookingConfirmedEmail } from '@/lib/booking-emails'
import { getStripe } from '@/lib/stripe'
import { sendEmail } from '@/lib/resend'
import {
  sessionCompletedBalanceEmail,
  bookingCancelledRefundedEmail,
} from '@/lib/email-templates'
import { zonedDateTime } from '@/lib/date'
import { computeCancellation, isLateCancellation } from '@/lib/cancellation/engine'
import { lateCancellationCount, LATE_CANCEL_PAUSE_THRESHOLD } from '@/lib/ranking/reliability'
import type { CancellationBreakdown } from '@/lib/cancellation/engine'

async function loadOwnedBooking(bookingId: string) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) throw new Error('Not signed in.')

  const { data: booking } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .single()

  if (!booking) throw new Error('Booking not found.')

  const { data: slot } = await supabase
    .from('availability_slots')
    .select('id, date, start_time, end_time, photographer_id')
    .eq('id', booking.slot_id)
    .single()

  if (!slot) throw new Error('Slot not found.')

  const { data: photographerProfile } = await supabase
    .from('photographer_profiles')
    .select('display_name, user_id')
    .eq('id', slot.photographer_id)
    .single()

  if (!photographerProfile || photographerProfile.user_id !== user.id) {
    throw new Error('You do not own this booking.')
  }

  const { data: client } = await supabase
    .from('profiles')
    .select('full_name, email')
    .eq('id', booking.client_id)
    .single()

  return {
    supabase,
    booking,
    slot,
    client: client ?? { full_name: null, email: null },
    photographer: photographerProfile,
  }
}

export async function confirmBooking(bookingId: string): Promise<void> {
  // Throws unless the signed-in photographer owns this booking.
  const { supabase } = await loadOwnedBooking(bookingId)

  const { error } = await supabase
    .from('bookings')
    .update({ status: 'confirmed' })
    .eq('id', bookingId)

  if (error) throw new Error(error.message)

  // Once per booking (notified_at flag); never fails the confirmation.
  after(() => sendBookingConfirmedEmail(bookingId))
}

// Photos handed over: the client's timeline shows "Photos delivered".
export async function markDelivered(bookingId: string): Promise<void> {
  const { supabase } = await loadOwnedBooking(bookingId)
  const { error } = await supabase
    .from('bookings')
    .update({ delivered_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('status', 'completed')
  if (error) throw new Error(error.message)
}

export async function completeBooking(bookingId: string): Promise<void> {
  const { supabase, booking, client, photographer } =
    await loadOwnedBooking(bookingId)

  const paymentsEnabled = process.env.PAYMENTS_ENABLED === 'true'

  // Payments disabled, or this booking predates payments (no balance on
  // file): just mark it completed, no balance checkout / email.
  if (!paymentsEnabled || booking.balance_amount == null) {
    const { error: freeError } = await supabase
      .from('bookings')
      .update({ status: 'completed' })
      .eq('id', bookingId)
    if (freeError) throw new Error(freeError.message)
    return
  }

  const { error } = await supabase
    .from('bookings')
    .update({ status: 'completed' })
    .eq('id', bookingId)

  if (error) throw new Error(error.message)

  // TODO(payments, policy v1): under the policy the balance is auto-charged 72h
  // BEFORE the session off the saved card — there should be no post-completion
  // balance checkout here. Kept as-is; deferred with the rest of the Stripe
  // timing (see docs/payments.md "Dormant Stripe flow status").
  const balanceSession = await getStripe().checkout.sessions.create({
    mode: 'payment',
    customer_email: client.email ?? undefined,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(Number(booking.balance_amount) * 100),
          product_data: {
            name: `Balance — session with ${photographer.display_name ?? 'your photographer'}`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      type: 'balance',
      booking_id: bookingId,
    },
    success_url: `${process.env.APP_URL}/booking/balance-paid`,
    cancel_url: `${process.env.APP_URL}/`,
    expires_at: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
  })

  if (client.email && balanceSession.url) {
    const { subject, html } = sessionCompletedBalanceEmail({
      clientName: client.full_name ?? 'there',
      photographerName: photographer.display_name ?? 'your photographer',
      balanceAmount: Number(booking.balance_amount),
      paymentLinkUrl: balanceSession.url,
    })
    await sendEmail({ to: client.email, subject, html })
  }
}

// Money for this booking moves outside GradSnap entirely (the client pays
// the photographer's own payment_link directly), so there's nothing to
// verify automatically — the photographer just tells us once they've been
// paid.
export async function setBookingPaymentStatus(
  bookingId: string,
  paymentStatus: 'pending' | 'paid'
): Promise<void> {
  const { supabase } = await loadOwnedBooking(bookingId)

  const { error } = await supabase
    .from('bookings')
    .update({ payment_status: paymentStatus })
    .eq('id', bookingId)

  if (error) throw new Error(error.message)
}

export async function cancelBooking(bookingId: string): Promise<void> {
  const { supabase, booking, slot, client, photographer } =
    await loadOwnedBooking(bookingId)

  let refundId: string | null = null
  if (
    booking.deposit_paid_at &&
    !booking.deposit_refunded_at &&
    booking.stripe_payment_intent_id
  ) {
    const refund = await getStripe().refunds.create({
      payment_intent: booking.stripe_payment_intent_id,
    })
    refundId = refund.id
  }

  // The photographer is cancelling. Flag the cancellation, mark whether it is
  // "late" (feeds reliability + the pause rule) and, when payments are on, store
  // the computed money breakdown. All dormant-safe when PAYMENTS_ENABLED=false.
  const now = new Date()
  const sessionStart = zonedDateTime(slot.date, slot.start_time.slice(0, 5))
  const late = isLateCancellation(sessionStart, now)

  let breakdown: CancellationBreakdown | null = null
  if (process.env.PAYMENTS_ENABLED === 'true') {
    const sessionPrice = Number(
      booking.package_price ?? (booking.deposit_amount ?? 0) + (booking.balance_amount ?? 0)
    )
    breakdown = computeCancellation(
      { sessionStart, bookedAt: new Date(booking.created_at), sessionPrice },
      'photographer',
      now
    )
  }

  const { error } = await supabase
    .from('bookings')
    .update({
      status: 'cancelled',
      cancelled_by: 'photographer',
      cancelled_at: now.toISOString(),
      cancelled_late: late,
      cancellation_breakdown: breakdown,
      ...(refundId
        ? {
            deposit_refunded_at: new Date().toISOString(),
            deposit_refund_id: refundId,
          }
        : {}),
    })
    .eq('id', bookingId)

  if (error) throw new Error(error.message)

  await supabase
    .from('availability_slots')
    .update({ is_booked: false })
    .eq('id', booking.slot_id)

  // Reliability: at LATE_CANCEL_PAUSE_THRESHOLD late cancellations this season,
  // pause the listing. Counting + pausing use the service client (the row is now
  // flagged, so the count includes this cancellation).
  if (late) {
    const service = createServiceClient()
    const lateCount = await lateCancellationCount(service, slot.photographer_id)
    if (lateCount >= LATE_CANCEL_PAUSE_THRESHOLD) {
      await service
        .from('photographer_profiles')
        .update({ listed: false })
        .eq('id', slot.photographer_id)
    }
  }

  if (client.email && booking.deposit_amount != null) {
    const { subject, html } = bookingCancelledRefundedEmail({
      clientName: client.full_name ?? 'there',
      photographerName: photographer.display_name ?? 'your photographer',
      depositAmount: Number(booking.deposit_amount),
    })
    await sendEmail({ to: client.email, subject, html })
  }
}
