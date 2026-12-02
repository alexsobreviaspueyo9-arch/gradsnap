import Link from 'next/link'
import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/dashboard/page-header'
import { LeadsTable } from '@/components/admin/leads-table'
import { ImportLeads } from '@/components/admin/import-leads'
import { RescoreButton } from '@/components/admin/rescore-button'
import { MessageQueue, type QueueMessage } from '@/components/admin/message-queue'
import { LEAD_ESTADOS, type Lead, type LeadEstado } from '@/types/database'

export const metadata: Metadata = { title: 'Leads · GradSnap admin' }

const ESTADO_LABELS: Record<LeadEstado, string> = {
  encontrado: 'Found',
  contactado: 'Contacted',
  respondio: 'Replied',
  cuenta_creada: 'Account created',
  perfil_completo: 'Profile complete',
  no_contactar: 'Do not contact',
}

// Skipped leads sink to the bottom; otherwise highest score first (unscored
// last), newest breaking ties.
function byScore(a: Lead, b: Lead): number {
  if (a.skip !== b.skip) return a.skip ? 1 : -1
  const sa = a.score ?? -1
  const sb = b.score ?? -1
  if (sa !== sb) return sb - sa
  return b.created_at.localeCompare(a.created_at)
}

export default async function AdminLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>
}) {
  await requireAdmin()

  const { estado } = await searchParams
  const filter = LEAD_ESTADOS.find((e) => e === estado) ?? null

  const supabase = createServiceClient()
  let query = supabase.from('leads').select('*')
  if (filter) query = query.eq('estado', filter)
  const { data: leads, error } = await query
  if (error) console.error('Loading leads failed:', error)

  // Approval queue: first-touch + follow-up drafts waiting for a human.
  const { data: queueRows } = await supabase
    .from('lead_messages')
    .select('id, channel, variant, body, status, follow_up_number, leads(nombre, contact_email)')
    .in('status', ['draft', 'approved'])
    .order('created_at', { ascending: true })

  const queue: QueueMessage[] = (queueRows ?? []).map((row) => {
    const lead = row.leads as unknown as { nombre: string; contact_email: string | null } | null
    return {
      id: row.id,
      lead_nombre: lead?.nombre ?? '(unknown)',
      lead_email: lead?.contact_email ?? null,
      channel: row.channel,
      variant: row.variant,
      body: row.body,
      status: row.status as 'draft' | 'approved',
      follow_up_number: row.follow_up_number,
    }
  })

  const startOfDay = new Date()
  startOfDay.setUTCHours(0, 0, 0, 0)
  const { count: sentToday } = await supabase
    .from('lead_messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sent')
    .gte('sent_at', startOfDay.toISOString())
  const { data: setting } = await supabase.from('recruiting_settings').select('daily_send_cap').eq('id', true).maybeSingle()

  const sorted = [...(leads ?? [])].sort(byScore)
  const groups = LEAD_ESTADOS.filter((e) => !filter || e === filter)
    .map((e) => ({ estado: e, leads: sorted.filter((l) => l.estado === e) }))
    .filter((g) => g.leads.length > 0)

  const tabs = [{ value: null, label: 'All' }, ...LEAD_ESTADOS.map((e) => ({ value: e, label: ESTADO_LABELS[e] }))]

  return (
    <>
      <PageHeader title="Leads" description="Photographers to contact, by status and score." />

      <ImportLeads />

      <div className="mb-6 flex justify-end">
        <RescoreButton />
      </div>

      <MessageQueue messages={queue} sentToday={sentToday ?? 0} cap={setting?.daily_send_cap ?? 10} />

      <nav aria-label="Filter by status" className="gs-scrollbar-none -mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
          {tabs.map((tab) => {
            const isActive = tab.value === filter
            return (
              <li key={tab.label}>
                <Link
                  href={tab.value ? `/admin/leads?estado=${tab.value}` : '/admin/leads'}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex h-11 shrink-0 items-center rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-colors',
                    isActive
                      ? 'bg-card text-foreground ring-1 ring-border'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {error && (
        <p className="mb-6 rounded-2xl bg-card p-4 text-sm text-destructive">
          Couldn&apos;t load the leads. Check SUPABASE_SERVICE_ROLE_KEY and that the migration has been run.
        </p>
      )}

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground gs-elev-1">
          No leads {filter ? `in "${ESTADO_LABELS[filter]}"` : 'yet'}.
        </p>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.estado} aria-labelledby={`estado-${group.estado}`}>
              <h2 id={`estado-${group.estado}`} className="mb-3 text-lg font-medium">
                {ESTADO_LABELS[group.estado]}{' '}
                <span className="text-muted-foreground tabular-nums">({group.leads.length})</span>
              </h2>
              <LeadsTable leads={group.leads} estadoLabels={ESTADO_LABELS} />
            </section>
          ))}
        </div>
      )}
    </>
  )
}
