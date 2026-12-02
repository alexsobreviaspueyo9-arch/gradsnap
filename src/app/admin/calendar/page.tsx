import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createClient } from '@/lib/supabase/server'
import { ClientCalendar } from '@/components/client/client-calendar'
import type { CalendarSlotRow } from '@/lib/client-calendar'

export const metadata: Metadata = { title: 'Calendar · GradSnap admin' }

// Read-only view of every bookable photographer's open + booked slots.
export default async function AdminCalendarPage() {
  await requireAdmin()
  const { data } = await (await createClient()).rpc('client_calendar_slots')
  const slots = (data ?? []) as CalendarSlotRow[]
  return (
    <ClientCalendar
      slots={slots}
      paymentsEnabled={process.env.PAYMENTS_ENABLED === 'true'}
      readOnly
    />
  )
}
