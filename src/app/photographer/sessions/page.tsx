import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatZonedDateTime } from '@/lib/date'
import {
  loadPhotographerSessions,
  tabMatches,
  STATUS_LABEL,
  type SessionTab,
  type DeliveryStatus,
} from '@/lib/deliveries'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Sessions — GradSnap' }

const TABS: { key: SessionTab; label: string }[] = [
  { key: 'to_deliver', label: 'To deliver' },
  { key: 'in_review', label: 'In review' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
]

const CHIP: Record<DeliveryStatus, string> = {
  awaiting_photos: 'bg-warning-fill text-warning',
  submitted: 'bg-secondary text-secondary-foreground',
  approved: 'bg-success-fill text-success',
  issue_reported: 'bg-destructive/10 text-destructive',
}

const EMPTY: Record<SessionTab, string> = {
  to_deliver: 'No sessions waiting for photos. When a client books you, it shows up here.',
  in_review: 'Nothing in review right now.',
  completed: 'No completed sessions yet.',
  all: 'No sessions yet. Bookings appear here so you can deliver the photos.',
}

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab: tabParam } = await searchParams
  const tab: SessionTab = TABS.some((t) => t.key === tabParam) ? (tabParam as SessionTab) : 'to_deliver'

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const all = await loadPhotographerSessions(supabase)
  const rows = all.filter((r) => tabMatches(tab, r.status))

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-[-0.03em]">Sessions</h1>

      <nav className="mb-6 flex flex-wrap gap-1 border-b border-border" aria-label="Session filters">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/photographer/sessions?tab=${t.key}`}
            aria-current={t.key === tab ? 'page' : undefined}
            className={cn(
              'min-h-11 border-b-2 px-3 py-2 text-sm font-semibold transition-colors',
              t.key === tab
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-16 text-center text-muted-foreground">
          {EMPTY[tab]}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {rows.map((r) => {
            const actionLabel =
              r.status === 'awaiting_photos' || r.status === 'issue_reported' ? 'Deliver photos' : 'View'
            return (
              <li key={r.deliveryId} className="border-b border-border last:border-b-0">
                <Link
                  href={`/photographer/sessions/${r.bookingId}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 transition-colors hover:bg-secondary/50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.clientName}</span>
                    <span className="block text-sm text-muted-foreground">
                      {r.startsAtISO ? formatZonedDateTime(new Date(r.startsAtISO)) : 'Date TBD'}
                      {r.place ? ` · ${r.place}` : ''}
                    </span>
                  </span>
                  <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', CHIP[r.status])}>
                    {STATUS_LABEL[r.status]}
                  </span>
                  <span className="text-sm font-semibold text-foreground underline underline-offset-4">
                    {actionLabel}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
