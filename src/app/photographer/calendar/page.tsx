import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { CalendarView } from '@/components/photographer/calendar/calendar-view'
import type { CalendarSlot, BookedOccurrence } from '@/lib/calendar/slots'

export const metadata: Metadata = { title: 'Calendar — GradSnap' }

export default async function PhotographerCalendarPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id, display_name')
    .eq('user_id', user.id)
    .single()
  if (!pp) redirect('/')

  const { data: slots } = await supabase
    .from('availability_slots')
    .select('id, starts_at, ends_at, rrule, exdates, is_booked, place_id, place_name, place_address, lat, lng')
    .eq('photographer_id', pp.id)

  const slotIds = (slots ?? []).map((s) => s.id)
  const { data: bookings } = slotIds.length
    ? await supabase
        .from('bookings')
        .select('slot_id, occurrence_start')
        .in('slot_id', slotIds)
        .not('occurrence_start', 'is', null)
        .neq('status', 'cancelled')
    : { data: [] }

  return (
    <CalendarView
      photographerId={pp.id}
      title={`${pp.display_name || 'Your'} photography session`}
      initialSlots={(slots ?? []) as unknown as CalendarSlot[]}
      booked={(bookings ?? []) as BookedOccurrence[]}
      mapsApiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null}
    />
  )
}
