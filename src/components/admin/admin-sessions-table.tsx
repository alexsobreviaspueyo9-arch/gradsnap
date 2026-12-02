'use client'

import { useMemo, useState } from 'react'
import { formatZonedDateTime } from '@/lib/date'
import type { AdminSessionRow, AdminSessions } from '@/lib/admin-sessions'
import { cn } from '@/lib/utils'

const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export function AdminSessionsTable({
  rows,
  summary,
  paymentsEnabled,
}: AdminSessions & { paymentsEnabled: boolean }) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [photographer, setPhotographer] = useState('all')

  const photographers = useMemo(
    () => [...new Set(rows.map((r) => r.photographer))].sort(),
    [rows]
  )
  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (status !== 'all' && r.status !== status) return false
        if (photographer !== 'all' && r.photographer !== photographer) return false
        if (q && !`${r.client} ${r.photographer}`.toLowerCase().includes(q.toLowerCase())) return false
        return true
      }),
    [rows, q, status, photographer]
  )

  const cards = [
    { label: 'Sessions booked', value: String(summary.count) },
    { label: 'Gross volume', value: usd(summary.gross) },
    { label: 'Our commission', value: usd(summary.commission) },
    { label: 'Photos to send', value: String(summary.photosToSend) },
  ]

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl font-bold tracking-[-0.05em]">Sessions booked</h1>

      {!paymentsEnabled ? (
        <p className="rounded-2xl bg-[var(--dash-maroon)] px-4 py-3 text-sm text-white">
          Payments are off. Amounts appear once payments are enabled.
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

      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          placeholder="Search client or photographer"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-11 min-w-[14rem] flex-1 rounded-[var(--radius-control)] border border-border bg-background px-3 text-sm"
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 rounded-[var(--radius-control)] border border-border bg-background px-3 text-sm">
          <option value="all">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select value={photographer} onChange={(e) => setPhotographer(e.target.value)} className="h-11 rounded-[var(--radius-control)] border border-border bg-background px-3 text-sm">
          <option value="all">All photographers</option>
          {photographers.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-[color:var(--dash-accent)]/10 bg-card px-4 py-16 text-center text-sm text-muted-foreground">
          No booked sessions yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-[color:var(--dash-accent)]/10 text-left text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-4 py-3">Session</th>
                <th className="px-4 py-3">Photographer</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3 text-right">Client paid</th>
                <th className="px-4 py-3 text-right">Payout</th>
                <th className="px-4 py-3 text-right">Commission</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <Row key={r.bookingId} r={r} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Row({ r }: { r: AdminSessionRow }) {
  return (
    <tr className="border-b border-[color:var(--dash-accent)]/10 last:border-b-0">
      <td className="px-4 py-3 font-medium uppercase tracking-[0.06em] text-muted-foreground">
        {r.startsAtISO ? formatZonedDateTime(new Date(r.startsAtISO)) : 'TBD'}
      </td>
      <td className="px-4 py-3">{r.photographer}</td>
      <td className="px-4 py-3">{r.client}</td>
      <td className="px-4 py-3 text-right tabular-nums">{usd(r.totalPaid)}</td>
      <td className="px-4 py-3 text-right tabular-nums">{usd(r.payout)}</td>
      <td className="px-4 py-3 text-right tabular-nums">{usd(r.commission)}</td>
      <td className="px-4 py-3">
        <span
          className={cn(
            'inline-block rounded-full px-2.5 py-1 text-xs font-medium',
            r.photosSent
              ? 'bg-[color:var(--dash-accent)]/8 text-foreground'
              : 'bg-[var(--dash-orange)] text-[color:var(--dash-ink)]'
          )}
        >
          {r.photosSent ? 'Paid · photos sent' : 'Paid · photos to send'}
        </span>
      </td>
    </tr>
  )
}
