'use client'

import { useCallback, useMemo, useState } from 'react'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import rrulePlugin from '@fullcalendar/rrule'
import type { DateSelectArg, EventClickArg } from '@fullcalendar/core'
import { APIProvider } from '@vis.gl/react-google-maps'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { zonedDateTime } from '@/lib/date'
import { buildRRule, parseRRule } from '@/lib/calendar/recurrence'
import { slotsToEvents, type CalendarSlot, type BookedOccurrence, type SlotPlace } from '@/lib/calendar/slots'
import { EventPopover, type DraftSlot, type SaveScope } from './event-popover'

const TZ = 'America/New_York'
const EMPTY_PLACE: SlotPlace = { place_id: null, place_name: null, place_address: null, lat: null, lng: null }

function nyParts(d: Date): { date: string; time: string } {
  return {
    date: d.toLocaleDateString('sv-SE', { timeZone: TZ }),
    time: d.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }),
  }
}
function startsIso(date: string, time: string): string {
  return zonedDateTime(date, time).toISOString()
}
function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd)
}

export function CalendarView({
  photographerId,
  title,
  initialSlots,
  booked,
  mapsApiKey,
}: {
  photographerId: string
  title: string
  initialSlots: CalendarSlot[]
  booked: BookedOccurrence[]
  mapsApiKey: string | null
}) {
  const supabase = createClient()
  const [slots, setSlots] = useState<CalendarSlot[]>(initialSlots)
  const [draft, setDraft] = useState<DraftSlot | null>(null)
  const hasKey = Boolean(mapsApiKey)

  const events = useMemo(() => slotsToEvents(slots, title, booked), [slots, title, booked])

  const reload = useCallback(async () => {
    const { data } = await supabase
      .from('availability_slots')
      .select('id, starts_at, ends_at, rrule, exdates, is_booked, place_id, place_name, place_address, lat, lng')
      .eq('photographer_id', photographerId)
    if (data) setSlots(data as unknown as CalendarSlot[])
  }, [supabase, photographerId])

  function openNew(arg: DateSelectArg) {
    const s = nyParts(arg.start)
    const e = nyParts(arg.end)
    setDraft({
      id: null,
      date: s.date,
      startTime: s.time,
      endTime: e.date === s.date ? e.time : '23:30',
      repeat: { kind: 'none' },
      place: EMPTY_PLACE,
      recurring: false,
    })
  }

  function openEdit(arg: EventClickArg) {
    const slotId = arg.event.extendedProps.slotId as string
    const slot = slots.find((x) => x.id === slotId)
    if (!slot) return
    if (arg.event.extendedProps.booked) {
      toast.message('This session is booked and can’t be edited.')
      return
    }
    const occStart = arg.event.start ?? new Date(slot.starts_at)
    const occEnd = arg.event.end ?? new Date(slot.ends_at)
    const s = nyParts(occStart)
    const e = nyParts(occEnd)
    setDraft({
      id: slot.id,
      date: s.date,
      startTime: s.time,
      endTime: e.time,
      repeat: parseRRule(slot.rrule),
      place: {
        place_id: slot.place_id,
        place_name: slot.place_name,
        place_address: slot.place_address,
        lat: slot.lat,
        lng: slot.lng,
      },
      recurring: Boolean(slot.rrule),
    })
  }

  function slotPayload(d: DraftSlot) {
    const starts_at = startsIso(d.date, d.startTime)
    const ends_at = startsIso(d.date, d.endTime)
    const rrule = buildRRule(d.repeat, { year: +d.date.slice(0, 4), month: +d.date.slice(5, 7), day: +d.date.slice(8, 10) })
    return {
      starts_at,
      ends_at,
      rrule,
      date: d.date,
      start_time: `${d.startTime}:00`,
      end_time: `${d.endTime}:00`,
      place_id: d.place.place_id,
      place_name: d.place.place_name,
      place_address: d.place.place_address,
      lat: d.place.lat,
      lng: d.place.lng,
    }
  }

  function hasOverlap(d: DraftSlot, payload: ReturnType<typeof slotPayload>): boolean {
    // Pragmatic check: single (non-recurring) open slots on the same instants.
    return slots.some(
      (s) => s.id !== d.id && !s.rrule && !s.is_booked && overlaps(payload.starts_at, payload.ends_at, s.starts_at, s.ends_at),
    )
  }

  async function handleSave(d: DraftSlot, scope: SaveScope) {
    if (new Date(startsIso(d.date, d.endTime)) <= new Date(startsIso(d.date, d.startTime))) {
      toast.error('End time must be after the start time.')
      return
    }
    const payload = slotPayload(d)
    if (hasOverlap(d, payload)) {
      toast.error('That time overlaps another open slot.')
      return
    }

    if (d.id === null) {
      const { error } = await supabase.from('availability_slots').insert({ photographer_id: photographerId, ...payload })
      if (error) return toast.error('Could not save the slot.')
    } else if (d.recurring && scope === 'single') {
      // One occurrence changed: ex-date it from the series and add a one-off.
      const slot = slots.find((x) => x.id === d.id)
      const exdates = [...(slot?.exdates ?? []), startsIso(d.date, d.startTime)]
      await supabase.from('availability_slots').update({ exdates }).eq('id', d.id)
      await supabase
        .from('availability_slots')
        .insert({ photographer_id: photographerId, ...payload, rrule: null })
    } else {
      const { error } = await supabase.from('availability_slots').update(payload).eq('id', d.id)
      if (error) return toast.error('Could not update the slot.')
    }
    setDraft(null)
    await reload()
    toast.success('Availability saved')
  }

  async function handleDelete(scope: SaveScope) {
    if (!draft?.id) return
    const slot = slots.find((x) => x.id === draft.id)
    if (slot?.rrule && scope === 'single') {
      const exdates = [...(slot.exdates ?? []), startsIso(draft.date, draft.startTime)]
      await supabase.from('availability_slots').update({ exdates }).eq('id', draft.id)
    } else {
      const { error } = await supabase.from('availability_slots').delete().eq('id', draft.id)
      if (error) return toast.error('Could not delete the slot.')
    }
    setDraft(null)
    await reload()
    toast.success('Availability updated')
  }

  const calendar = (
    <div className="gs-fc rounded-2xl border border-border bg-card p-2 sm:p-4">
      <FullCalendar
        plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin, rrulePlugin]}
        initialView="timeGridWeek"
        headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' }}
        buttonText={{ today: 'Today', day: 'Day', week: 'Week', month: 'Month' }}
        timeZone={TZ}
        nowIndicator
        slotMinTime="06:00:00"
        slotMaxTime="22:00:00"
        allDaySlot={false}
        height="auto"
        expandRows
        selectable
        selectMirror
        select={openNew}
        eventClick={openEdit}
        eventTimeFormat={{ hour: 'numeric', minute: '2-digit', meridiem: 'short' }}
        slotLabelFormat={{ hour: 'numeric', minute: '2-digit', meridiem: 'short' }}
        events={events}
      />
    </div>
  )

  const content = (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-[-0.03em]">Calendar</h1>
      {calendar}

      {draft ? (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/20 p-4"
          onClick={() => setDraft(null)}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <EventPopover
              draft={draft}
              title={title}
              hasKey={hasKey}
              onSave={handleSave}
              onDelete={handleDelete}
              onClose={() => setDraft(null)}
            />
          </div>
        </div>
      ) : null}
    </div>
  )

  // One APIProvider for the whole tree so the Maps script loads once.
  return hasKey ? <APIProvider apiKey={mapsApiKey as string}>{content}</APIProvider> : content
}
