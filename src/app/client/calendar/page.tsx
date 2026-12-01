import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ClientCalendar } from '@/components/client/client-calendar'
import { BookingSuccess } from '@/components/client/booking-success'
import { formatZonedDateTime } from '@/lib/date'
import type { CalendarSlotRow } from '@/lib/client-calendar'

export const metadata: Metadata = { title: 'Calendar — GradSnap' }

async function loadSuccess(
  supabase: Awaited<ReturnType<typeof createClient>>,
  slotId: string,
  userId: string
) {
  const { data: booking } = await supabase
    .from('bookings')
    .select('slot_id, occurrence_start')
    .eq('slot_id', slotId)
    .eq('client_id', userId)
    .neq('status', 'cancelled')
    .maybeSingle()
  if (!booking) return null
  const { data: slot } = await supabase
    .from('availability_slots')
    .select('photographer_id, place_name')
    .eq('id', slotId)
    .single()
  if (!slot) return null
  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('display_name')
    .eq('id', slot.photographer_id)
    .single()
  const { data: conv } = await supabase
    .from('conversations')
    .select('id')
    .eq('client_id', userId)
    .eq('photographer_id', slot.photographer_id)
    .maybeSingle()
  return {
    photographerName: pp?.display_name ?? 'your photographer',
    when: booking.occurrence_start ? formatZonedDateTime(new Date(booking.occurrence_start)) : '',
    place: slot.place_name ?? null,
    conversationId: conv?.id ?? null,
  }
}

export default async function ClientCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ booked?: string }>
}) {
  const { booked } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data }, success] = await Promise.all([
    supabase.rpc('client_calendar_slots'),
    booked ? loadSuccess(supabase, booked, user.id) : Promise.resolve(null),
  ])
  const slots = (data ?? []) as CalendarSlotRow[]

  return (
    <>
      {success ? <BookingSuccess {...success} /> : null}
      <ClientCalendar slots={slots} paymentsEnabled={process.env.PAYMENTS_ENABLED === 'true'} />
    </>
  )
}
