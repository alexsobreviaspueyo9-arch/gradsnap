import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatZonedDateTime } from '@/lib/date'
import { loadEarnings, LEDGER_LABEL, type LedgerStatus } from '@/lib/earnings'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Earnings — GradSnap' }

const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

const CHIP: Record<LedgerStatus, string> = {
  eligible: 'dash-chip-action',
  pending: 'dash-chip-progress',
  paid: 'dash-chip-done',
  failed: 'dash-chip-progress',
  void: 'dash-chip-progress',
}

export default async function EarningsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { rows, summary } = await loadEarnings(supabase)
  const paymentsOn = process.env.PAYMENTS_ENABLED === 'true'

  const cards = [
    { label: 'Available', value: summary.available, hint: 'Approved, ready to pay out' },
    { label: 'Pending', value: summary.pending, hint: 'Sessions not yet approved' },
    { label: 'Paid', value: summary.paid, hint: 'Already paid out' },
  ]

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-[-0.03em]">Earnings</h1>

      {!paymentsOn ? (
        <p className="mb-6 rounded-2xl bg-[var(--dash-maroon)] px-4 py-3 text-sm text-white">
          Payments open in spring. Sessions you deliver now are tracked here.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div
            key={c.label}
            className={cn(
              'rounded-2xl border border-border bg-card p-4',
              c.label === 'Available' && 'border-t-[3px] border-t-[var(--dash-orange)]',
            )}
          >
            <p className="text-sm font-medium text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-4xl font-bold tracking-[-0.04em]">{usd(c.value)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold tracking-[-0.02em]">Sessions</h2>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-16 text-center text-muted-foreground">
          No earnings yet. Delivered and approved sessions show up here.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {rows.map((r) => (
            <li key={r.bookingId} className="border-b border-border last:border-b-0">
              <details className="group">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 hover:bg-secondary/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.clientName}</span>
                    <span className="block text-sm text-muted-foreground">
                      {r.startsAtISO ? formatZonedDateTime(new Date(r.startsAtISO)) : 'Date TBD'}
                    </span>
                  </span>
                  <span className="font-semibold">{usd(r.net)}</span>
                  <span className={cn('dash-chip rounded-full px-2.5 py-1', CHIP[r.status])}>
                    {LEDGER_LABEL[r.status]}
                  </span>
                </summary>
                <dl className="space-y-1 border-t border-border bg-secondary/20 px-4 py-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Session price</dt>
                    <dd>{usd(r.sessionPrice)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      Platform fee ({r.platformFee === 0 ? '0%' : '15%'})
                    </dt>
                    <dd>−{usd(r.platformFee)}</dd>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <dt>You receive</dt>
                    <dd>{usd(r.net)}</dd>
                  </div>
                </dl>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
