import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { sessionMoney } from '@/lib/admin-money'

export const metadata: Metadata = { title: 'Earnings · GradSnap admin' }

const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
const monthKey = (iso: string) => iso.slice(0, 7)
const monthLabel = (key: string) =>
  new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })

export default async function AdminEarningsPage() {
  await requireAdmin()
  const service = createServiceClient()
  const { data: ledger } = await service
    .from('payout_ledger')
    .select('booking_id, gross_cents, client_fee_cents, platform_fee_cents, net_cents, status, created_at')

  const rows = ledger ?? []
  const thisMonth = monthKey(new Date().toISOString())
  let allTime = 0
  let month = 0
  let pending = 0
  const byMonth = new Map<string, number>()
  for (const l of rows) {
    const c = sessionMoney(l).commission
    allTime += c
    if (monthKey(l.created_at) === thisMonth) month += c
    if (l.status === 'pending') pending += c
    const k = monthKey(l.created_at)
    byMonth.set(k, (byMonth.get(k) ?? 0) + c)
  }

  // Last 6 months, oldest first.
  const months: { key: string; value: number }[] = []
  const now = new Date()
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    months.push({ key: k, value: byMonth.get(k) ?? 0 })
  }
  const maxBar = Math.max(1, ...months.map((m) => m.value))

  const stripeConnected = !!process.env.STRIPE_SECRET_KEY && process.env.PAYMENTS_ENABLED === 'true'

  const cards = [
    { label: 'Commission this month', value: usd(month) },
    { label: 'Commission all time', value: usd(allTime) },
    { label: 'Pending commission', value: usd(pending) },
    { label: 'Refunds / disputes', value: usd(0) },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold tracking-[-0.05em]">Earnings</h1>
        <span
          className={
            stripeConnected
              ? 'rounded-full bg-[color:var(--dash-accent)]/8 px-3 py-1 text-xs font-medium'
              : 'rounded-full bg-[var(--dash-maroon)] px-3 py-1 text-xs font-medium text-white'
          }
        >
          {stripeConnected ? 'Stripe connected' : 'Stripe not connected'}
        </span>
      </div>

      {!stripeConnected ? (
        <p className="rounded-2xl border border-[color:var(--dash-accent)]/10 bg-card px-4 py-3 text-sm text-muted-foreground">
          Connect Stripe to reconcile with real charges: set <code className="font-mono">STRIPE_SECRET_KEY</code>{' '}
          and <code className="font-mono">PAYMENTS_ENABLED=true</code>. Figures below come from the ledger.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-3xl font-bold tracking-[-0.04em]">{c.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-[-0.03em]">Commission by month</h2>
        <div className="mt-6 flex h-40 items-end gap-3">
          {months.map((m) => (
            <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
              <div
                className="w-full rounded-t-lg bg-[var(--dash-maroon)]"
                style={{ height: `${Math.round((m.value / maxBar) * 100)}%`, minHeight: m.value > 0 ? 4 : 0 }}
                title={usd(m.value)}
              />
              <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {monthLabel(m.key)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
