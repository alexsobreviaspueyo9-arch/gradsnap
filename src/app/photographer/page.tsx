import type { Metadata } from 'next'
import { after } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loadSetupProgress } from '@/lib/photographer-setup-data'
import { SetupCard } from '@/components/photographer/setup-card'
import { formatDateHeading, todayISODate } from '@/lib/date'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Home — GradSnap' }

const STATUS_CHIP: Record<string, string> = {
  pending: 'dash-chip-progress',
  confirmed: 'dash-chip-action',
  completed: 'dash-chip-done',
}
const STATUS_LABEL: Record<string, string> = {
  pending: 'Requested',
  confirmed: 'Confirmed',
  completed: 'Delivered',
}

type UpcomingSession = {
  id: string
  date: string
  time: string
  place: string | null
  client: string
  status: string
}

export default async function PhotographerHome() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Lazy fallback for the delivery-reminder cron (idempotent, non-blocking).
  after(() => supabase.rpc('send_delivery_reminders'))

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id, display_name')
    .eq('user_id', user.id)
    .single()
  if (!pp) redirect('/')

  const [{ data: profile }, progress] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).single(),
    loadSetupProgress(supabase, pp.id),
  ])
  const firstName = (pp.display_name || profile?.full_name || '').trim().split(/\s+/)[0] || null

  // Upcoming sessions: future, still-active bookings on this photographer's slots.
  const { data: slots } = await supabase
    .from('availability_slots')
    .select('id, date, start_time, place_name')
    .eq('photographer_id', pp.id)
    .gte('date', todayISODate())
  const slotById = new Map((slots ?? []).map((s) => [s.id, s]))
  const slotIds = [...slotById.keys()]
  const { data: bookings } =
    slotIds.length > 0
      ? await supabase
          .from('bookings')
          .select('id, slot_id, client_id, status')
          .in('slot_id', slotIds)
          .in('status', ['pending', 'confirmed'])
      : { data: [] }
  const clientIds = [...new Set((bookings ?? []).map((b) => b.client_id))]
  const { data: clients } =
    clientIds.length > 0
      ? await supabase.from('profiles').select('id, full_name').in('id', clientIds)
      : { data: [] }
  const nameOf = (id: string) => (clients ?? []).find((c) => c.id === id)?.full_name ?? 'Client'

  const sessions: UpcomingSession[] = (bookings ?? [])
    .map((b): UpcomingSession | null => {
      const slot = slotById.get(b.slot_id)
      if (!slot) return null
      return {
        id: b.id,
        date: slot.date,
        time: slot.start_time.slice(0, 5),
        place: slot.place_name ?? null,
        client: nameOf(b.client_id),
        status: b.status,
      }
    })
    .filter((s): s is UpcomingSession => s !== null)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
    .slice(0, 6)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">Home</p>
        <h1 className="mt-1 text-4xl font-bold tracking-[-0.05em]">
          {progress.complete && firstName ? `Welcome back, ${firstName}` : 'Welcome to GradSnap'}
        </h1>
      </div>

      <SetupCard progress={progress} />

      <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
        <h2 className="text-2xl font-bold tracking-[-0.05em]">Upcoming sessions</h2>
        {sessions.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No sessions booked yet. They&apos;ll show up here once clients book you.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[color:var(--dash-accent)]/10">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="w-40 shrink-0 text-[13px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  {formatDateHeading(s.date)} · {s.time}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{s.client}</span>
                  {s.place ? (
                    <span className="block truncate text-sm text-muted-foreground">{s.place}</span>
                  ) : null}
                </span>
                <span className={cn('dash-chip rounded-full px-2.5 py-1', STATUS_CHIP[s.status])}>
                  {STATUS_LABEL[s.status] ?? s.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
