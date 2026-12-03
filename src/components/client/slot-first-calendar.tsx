'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { zonedDateTime } from '@/lib/date'
import { fromPrice, type CardStats } from '@/lib/photographer-cards'
import type { CalendarSlotRow } from '@/lib/client-calendar'
import { reserveSession } from '@/app/client/calendar/actions'
import { recordRankingEvents } from '@/app/client/calendar/ranking-actions'
import { Button } from '@/components/ui/button'

type Props = {
  slots: CalendarSlotRow[]
  cardStats: Record<string, CardStats>
  order: string[]
  configVersion: number
  paymentsEnabled: boolean
}

// One bookable time, shared by N photographers. Photographers are ordered by the
// server ranking; the UI shows them as identical cards (no visual difference).
type TimeCell = { key: string; date: string; start: string; end: string; place: string | null; slots: CalendarSlotRow[] }

function dayLabel(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}
function timeLabel(hhmm: string): string {
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`
}

export function SlotFirstCalendar({ slots: initialSlots, cardStats, order, configVersion, paymentsEnabled }: Props) {
  const [slots, setSlots] = useState(initialSlots)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  // Live updates: a slot booked/held by anyone disappears from the open list.
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('slot-first-calendar')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'availability_slots' }, (payload) => {
        const row = payload.new as { id: string; is_booked: boolean; held_until: string | null }
        const open = !row.is_booked && !(row.held_until && new Date(row.held_until).getTime() > Date.now())
        setSlots((prev) =>
          prev.map((s) => (s.slot_id === row.id ? { ...s, status: open ? 'open' : 'booked' } : s))
        )
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const rankIndex = useMemo(() => new Map(order.map((id, i) => [id, i])), [order])

  // Group open slots by time (and place), ordering photographers inside each cell
  // by the server ranking.
  const cellsByDay = useMemo(() => {
    const cells = new Map<string, TimeCell>()
    for (const s of slots) {
      if (s.status !== 'open') continue
      const key = `${s.slot_date}|${s.start_time}|${s.place_name ?? ''}`
      const cell = cells.get(key) ?? { key, date: s.slot_date, start: s.start_time, end: s.end_time, place: s.place_name, slots: [] }
      cell.slots.push(s)
      cells.set(key, cell)
    }
    for (const cell of cells.values()) {
      cell.slots.sort((a, b) => (rankIndex.get(a.photographer_id) ?? 1e9) - (rankIndex.get(b.photographer_id) ?? 1e9))
    }
    const byDay = new Map<string, TimeCell[]>()
    for (const cell of [...cells.values()].sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`))) {
      const list = byDay.get(cell.date) ?? []
      list.push(cell)
      byDay.set(cell.date, list)
    }
    return byDay
  }, [slots, rankIndex])

  function openCell(cell: TimeCell) {
    setOpenKey((k) => (k === cell.key ? null : cell.key))
    if (openKey !== cell.key) {
      void recordRankingEvents(
        cell.slots.map((s, i) => ({ photographerId: s.photographer_id, event: 'impression' as const, position: i })),
        configVersion
      )
    }
  }

  async function reserve(cell: TimeCell, slot: CalendarSlotRow, position: number) {
    setBusy(slot.slot_id)
    void recordRankingEvents(
      [
        { photographerId: slot.photographer_id, event: 'click', position },
        { photographerId: slot.photographer_id, event: 'booking', position },
      ],
      configVersion
    )
    const occurrence = slot.rrule ? zonedDateTime(cell.date, cell.start.slice(0, 5)).toISOString() : null
    const res = await reserveSession(slot.slot_id, occurrence)
    setBusy(null)
    if ('error' in res) {
      toast.error(res.error)
      return
    }
    window.location.assign(res.redirectUrl)
  }

  const days = [...cellsByDay.keys()]

  return (
    <div>
      <h1 className="mb-1 text-4xl font-bold tracking-[-0.05em]">Calendar</h1>
      <p className="mb-6 text-sm text-muted-foreground">Pick a time, then choose from the photographers available.</p>

      {days.length === 0 ? (
        <p className="rounded-[var(--radius-card)] border border-border bg-card px-4 py-16 text-center text-sm text-muted-foreground">
          No open sessions yet. Check back soon.
        </p>
      ) : (
        <div className="space-y-6">
          {days.map((date) => (
            <section key={date}>
              <h2 className="mb-2 text-lg font-bold tracking-[-0.03em]">{dayLabel(date)}</h2>
              <ul className="space-y-2">
                {(cellsByDay.get(date) ?? []).map((cell) => {
                  const open = openKey === cell.key
                  return (
                    <li key={cell.key} className="rounded-[var(--radius-card)] border border-border bg-card">
                      <button
                        type="button"
                        onClick={() => openCell(cell)}
                        aria-expanded={open}
                        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <span className="font-semibold tabular-nums">
                          {timeLabel(cell.start)}
                          {cell.place ? <span className="ml-2 font-normal text-muted-foreground">{cell.place}</span> : null}
                        </span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {cell.slots.length} {cell.slots.length === 1 ? 'photographer' : 'photographers'} available
                        </span>
                      </button>

                      {open ? (
                        <ul className="border-t border-border">
                          {cell.slots.map((slot, i) => {
                            const stats = cardStats[slot.photographer_id]
                            const price = fromPrice(slot.base_price, stats?.minPackagePrice ?? null)
                            return (
                              <li key={slot.slot_id} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
                                <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-muted">
                                  {stats?.coverImageUrl ?? slot.avatar_url ? (
                                    <Image src={(stats?.coverImageUrl ?? slot.avatar_url) as string} alt="" fill sizes="48px" className="object-cover" />
                                  ) : null}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-medium">{slot.photographer_name ?? 'Photographer'}</span>
                                  <span className="block text-sm text-muted-foreground">
                                    {price != null ? `from $${price}` : 'Price on request'}
                                    {stats?.ratingAvg != null ? ` · ${stats.ratingAvg.toFixed(1)}★ (${stats.reviewCount})` : ''}
                                  </span>
                                </span>
                                <Button
                                  type="button"
                                  size="sm"
                                  className="h-11 shrink-0"
                                  disabled={busy === slot.slot_id || !paymentsEnabled}
                                  onClick={() => reserve(cell, slot, i)}
                                >
                                  {paymentsEnabled ? `Reserve ${timeLabel(cell.start)}` : 'Opens soon'}
                                </Button>
                              </li>
                            )
                          })}
                        </ul>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
