import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { formatZonedDateTime } from '@/lib/date'
import { BroadcastCompose } from '@/components/admin/broadcast-compose'

export const metadata: Metadata = { title: 'Notification sends · GradSnap admin' }

const AUDIENCE_LABEL: Record<string, string> = {
  photographers: 'Photographers',
  clients: 'Clients',
  everyone: 'Everyone',
}

export default async function AdminNotificationsPage() {
  await requireAdmin()
  const { data: history } = await createServiceClient()
    .from('admin_broadcasts')
    .select('id, title, audience, recipient_count, created_at')
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl font-bold tracking-[-0.05em]">Notification sends</h1>
      <BroadcastCompose />

      <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-[-0.03em]">History</h2>
        {!history || history.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No notifications sent yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[color:var(--dash-accent)]/10">
            {history.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="w-44 shrink-0 text-[13px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  {formatZonedDateTime(new Date(b.created_at))}
                </span>
                <span className="rounded-full bg-[color:var(--dash-accent)]/8 px-2.5 py-1 text-xs font-medium">
                  {AUDIENCE_LABEL[b.audience] ?? b.audience}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{b.title}</span>
                <span className="text-sm text-muted-foreground">
                  {b.recipient_count} recipient{b.recipient_count === 1 ? '' : 's'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
