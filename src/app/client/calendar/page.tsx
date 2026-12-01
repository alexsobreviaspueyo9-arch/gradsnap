import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ClientCalendar } from '@/components/client/client-calendar'
import type { CalendarSlotRow } from '@/lib/client-calendar'

export const metadata: Metadata = { title: 'Calendar — GradSnap' }

export default async function ClientCalendarPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data } = await supabase.rpc('client_calendar_slots')
  const slots = (data ?? []) as CalendarSlotRow[]

  return <ClientCalendar slots={slots} paymentsEnabled={process.env.PAYMENTS_ENABLED === 'true'} />
}
