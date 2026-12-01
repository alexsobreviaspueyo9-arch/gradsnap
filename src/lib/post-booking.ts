import { createServiceClient } from '@/lib/supabase/service'
import { sendEmail } from '@/lib/resend'
import { bookingAutoMessage, bookingCreatedNotification } from '@/lib/notifications/templates'
import { postBookingDone } from '@/lib/booking-flow'
import { SITE_URL } from '@/lib/site'

const TZ = 'America/New_York'
const firstName = (n: string | null | undefined) => (n?.trim().split(/\s+/)[0] ?? '') || null

function whenLabel(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('en-US', {
    timeZone: TZ,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

// Runs everything after a slot is paid for. Idempotent: a second call (e.g. a
// duplicate webhook) does nothing, because the auto chat message already exists.
export async function runPostBooking(bookingId: string): Promise<void> {
  const supabase = createServiceClient()

  const { data: booking } = await supabase
    .from('bookings')
    .select('id, slot_id, client_id, occurrence_start')
    .eq('id', bookingId)
    .single()
  if (!booking) return

  const { count: autoCount } = await supabase
    .from('booking_messages')
    .select('id', { count: 'exact', head: true })
    .eq('booking_id', bookingId)
    .eq('kind', 'auto')
  if (postBookingDone(autoCount ?? 0)) return

  const { data: slot } = await supabase
    .from('availability_slots')
    .select('photographer_id, place_name')
    .eq('id', booking.slot_id)
    .single()
  if (!slot) return

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('user_id, display_name')
    .eq('id', slot.photographer_id)
    .single()
  const { data: client } = await supabase
    .from('profiles')
    .select('full_name, email')
    .eq('id', booking.client_id)
    .single()

  const when = booking.occurrence_start ? whenLabel(booking.occurrence_start) : 'your session'
  const place = slot.place_name ?? 'the agreed meeting point'
  const photographerName = pp?.display_name ?? 'your photographer'

  // Conversation (reuse or create).
  let conversationId: string | null = null
  const { data: existing } = await supabase
    .from('conversations')
    .select('id')
    .eq('client_id', booking.client_id)
    .eq('photographer_id', slot.photographer_id)
    .maybeSingle()
  if (existing) {
    conversationId = existing.id
  } else {
    const { data: created } = await supabase
      .from('conversations')
      .insert({ client_id: booking.client_id, photographer_id: slot.photographer_id, created_by: booking.client_id })
      .select('id')
      .single()
    conversationId = created?.id ?? null
  }
  if (!conversationId) return

  // Auto client message + system "booked" line.
  await supabase.from('booking_messages').insert([
    {
      conversation_id: conversationId,
      booking_id: bookingId,
      sender_id: booking.client_id,
      kind: 'auto',
      body: bookingAutoMessage({
        photographerFirstName: firstName(pp?.display_name) ?? 'there',
        whenLabel: when,
        place,
      }),
    },
    {
      conversation_id: conversationId,
      booking_id: bookingId,
      sender_id: booking.client_id,
      kind: 'system',
      body: `Session booked · ${when} · ${place}`,
    },
  ])

  // Notifications: photographer + client.
  const convHref = `/photographer/messages?conversation=${conversationId}`
  const photographerNote = bookingCreatedNotification({
    clientName: firstName(client?.full_name) ?? 'A client',
    whenLabel: when,
    place,
    conversationHref: convHref,
  })
  const rows: {
    user_id: string
    type: string
    title: string
    body: string
    link: string | null
    source: 'system'
  }[] = []
  if (pp?.user_id) {
    rows.push({ user_id: pp.user_id, type: 'booking', title: photographerNote.title, body: photographerNote.body, link: photographerNote.link, source: 'system' })
  }
  rows.push({
    user_id: booking.client_id,
    type: 'booking',
    title: 'Session confirmed',
    body: `You're booked with ${photographerName} for ${when}.`,
    link: '/client/sessions',
    source: 'system' as const,
  })
  await supabase.from('notifications').insert(rows)

  // Email the client.
  if (client?.email) {
    await sendEmail({
      to: client.email,
      subject: `You're booked: ${photographerName} photography session`,
      html:
        `<p>You're booked, ${firstName(client.full_name) ?? 'there'}.</p>` +
        `<p><strong>Photographer:</strong> ${photographerName}<br>` +
        `<strong>When:</strong> ${when}<br>` +
        `<strong>Meeting point:</strong> ${place}</p>` +
        `<p><a href="${SITE_URL}/client/sessions" style="background:#E5751F;color:#1A060D;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">View your session</a></p>` +
        `<p>Need to change something? Message ${photographerName} from the Messages tab.</p>`,
      text: `You're booked with ${photographerName} for ${when} at ${place}. View your session: ${SITE_URL}/client/sessions`,
    }).catch(() => {})
  }
}
