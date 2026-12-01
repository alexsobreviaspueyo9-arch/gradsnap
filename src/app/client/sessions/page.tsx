import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loadClientBookings } from '@/lib/client-bookings'
import { ClientBookingsList } from '@/components/client/client-bookings-list'

export const metadata: Metadata = { title: 'Sessions — GradSnap' }

export default async function ClientSessionsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const bookings = await loadClientBookings(supabase, user.id)

  return (
    <div>
      <h1 className="mb-6 text-4xl font-bold tracking-[-0.05em]">Your sessions</h1>
      <ClientBookingsList
        bookings={bookings}
        calendarHref={(id) => `/dashboard/client/bookings/${id}/calendar`}
      />
    </div>
  )
}
