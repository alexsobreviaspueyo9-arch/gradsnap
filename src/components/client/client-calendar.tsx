'use client'

import { useMemo, useState } from 'react'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import dayGridPlugin from '@fullcalendar/daygrid'
import type { EventClickArg, EventInput } from '@fullcalendar/core'
import { toast } from 'sonner'
import { zonedDateTime } from '@/lib/date'
import { colorForPhotographer, legendFromSlots, type CalendarSlotRow } from '@/lib/client-calendar'
import { reserveSession } from '@/app/client/calendar/actions'
import { SessionPopover } from './session-popover'

const TZ = 'America/New_York'

export function ClientCalendar({
  slots,
  paymentsEnabled,
}: {
  slots: CalendarSlotRow[]
  paymentsEnabled: boolean
}) {
  const legend = useMemo(() => legendFromSlots(slots), [slots])
  const slotById = useMemo(() => new Map(slots.map((s) => [s.slot_id, s])), [slots])
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<CalendarSlotRow | null>(null)
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null)
  const [reserving, setReserving] = useState(false)

  const events: EventInput[] = useMemo(
    () =>
      slots
        .filter((s) => !hidden.has(s.photographer_id))
        .map((s) => {
          const color = colorForPhotographer(s.photographer_id)
          const booked = s.status !== 'open'
          return {
            id: s.slot_id,
            title: `${s.photographer_name ?? 'Photographer'} photography session`,
            start: zonedDateTime(s.slot_date, s.start_time.slice(0, 5)).toISOString(),
            end: zonedDateTime(s.slot_date, s.end_time.slice(0, 5)).toISOString(),
            backgroundColor: booked ? '#2A0A14' : color.bg,
            borderColor: booked ? '#2A0A14' : color.bg,
            textColor: booked ? '#B8B0B3' : color.text,
            editable: false,
            classNames: booked ? ['gs-cal-booked'] : [],
            extendedProps: { status: s.status },
          }
        }),
    [slots, hidden]
  )

  function onEventClick(arg: EventClickArg) {
    const slot = slotById.get(arg.event.id)
    if (!slot || slot.status !== 'open') return
    setAnchor({ x: arg.jsEvent.clientX, y: arg.jsEvent.clientY })
    setSelected(slot)
  }

  function toggle(id: string) {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function onReserve() {
    if (!selected) return
    setReserving(true)
    const res = await reserveSession(selected.slot_id)
    setReserving(false)
    if ('error' in res) {
      toast.error(res.error)
      return
    }
    window.location.href = res.redirectUrl
  }

  return (
    <div className="gs-fc gs-fc-client">
      <h1 className="mb-4 text-4xl font-bold tracking-[-0.05em]">Calendar</h1>

      {legend.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {legend.map((p) => {
            const off = hidden.has(p.id)
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggle(p.id)}
                aria-pressed={!off}
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[color:var(--dash-accent)]/20 px-3 text-sm font-medium transition-opacity"
                style={{ opacity: off ? 0.4 : 1 }}
              >
                <span aria-hidden className="size-3 rounded-full" style={{ background: p.color.bg }} />
                {p.name}
              </button>
            )
          })}
        </div>
      ) : (
        <p className="rounded-2xl border border-[color:var(--dash-accent)]/10 bg-card px-4 py-16 text-center text-sm text-muted-foreground">
          No open sessions yet. Check back soon.
        </p>
      )}

      {legend.length > 0 ? (
        <div className="overflow-hidden rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-2 sm:p-4">
          <FullCalendar
            plugins={[timeGridPlugin, dayGridPlugin]}
            initialView="timeGridWeek"
            timeZone={TZ}
            headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridWeek,timeGridDay,dayGridMonth' }}
            buttonText={{ today: 'Today', week: 'Week', day: 'Day', month: 'Month' }}
            slotMinTime="08:00:00"
            slotMaxTime="18:00:00"
            allDaySlot={false}
            nowIndicator
            height="auto"
            expandRows
            dayHeaderContent={(arg) => {
              if (arg.view.type === 'dayGridMonth') return undefined
              const weekday = arg.date.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'short' })
              const day = arg.date.toLocaleDateString('en-US', { timeZone: TZ, day: 'numeric' })
              return (
                <div className="flex flex-col items-center gap-1 py-1">
                  <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                    {weekday}
                  </span>
                  <span
                    className={
                      arg.isToday
                        ? 'flex size-7 items-center justify-center rounded-full bg-[var(--dash-orange)] text-sm font-bold text-[color:var(--dash-ink)]'
                        : 'text-sm font-semibold'
                    }
                  >
                    {day}
                  </span>
                </div>
              )
            }}
            events={events}
            eventClick={onEventClick}
            eventContent={(arg) => {
              const booked = arg.event.extendedProps.status !== 'open'
              return (
                <div className="px-1 py-0.5 text-xs leading-tight">
                  <div className={booked ? 'font-medium uppercase tracking-[0.08em]' : 'font-semibold'}>
                    {booked ? 'Booked' : arg.timeText}
                  </div>
                  <div className={booked ? 'truncate line-through opacity-80' : 'truncate'}>
                    {arg.event.title}
                  </div>
                </div>
              )
            }}
          />
        </div>
      ) : null}

      {selected ? (
        <SessionPopover
          slot={selected}
          color={colorForPhotographer(selected.photographer_id)}
          paymentsEnabled={paymentsEnabled}
          reserving={reserving}
          anchor={anchor}
          onReserve={onReserve}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  )
}
