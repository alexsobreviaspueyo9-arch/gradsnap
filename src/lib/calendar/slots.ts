import type { EventInput } from '@fullcalendar/core'

export type SlotPlace = {
  place_id: string | null
  place_name: string | null
  place_address: string | null
  lat: number | null
  lng: number | null
}

export type CalendarSlot = SlotPlace & {
  id: string
  starts_at: string // ISO
  ends_at: string // ISO
  rrule: string | null
  exdates: string[] // ISO timestamps
  is_booked: boolean
}

export type BookedOccurrence = { slot_id: string; occurrence_start: string }

// iCal UTC stamp, e.g. 20260328T190000Z.
function toICS(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function durationString(startIso: string, endIso: string): string {
  const ms = Math.max(0, new Date(endIso).getTime() - new Date(startIso).getTime())
  const mins = Math.round(ms / 60000)
  const hh = String(Math.floor(mins / 60)).padStart(2, '0')
  const mm = String(mins % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

const BOOKED_CLASS = 'fc-slot-booked'
const OPEN_CLASS = 'fc-slot-open'

// Build FullCalendar events. Recurring slots render through the rrule plugin;
// each booked occurrence is overlaid as its own locked event and ex-dated out
// of the recurring series so it is not drawn twice.
export function slotsToEvents(
  slots: CalendarSlot[],
  title: string,
  booked: BookedOccurrence[],
): EventInput[] {
  const bookedBySlot = new Map<string, string[]>()
  for (const b of booked) {
    const list = bookedBySlot.get(b.slot_id) ?? []
    list.push(new Date(b.occurrence_start).toISOString())
    bookedBySlot.set(b.slot_id, list)
  }

  const events: EventInput[] = []

  for (const slot of slots) {
    const slotBooked = bookedBySlot.get(slot.id) ?? []
    const props = {
      slotId: slot.id,
      place: {
        place_id: slot.place_id,
        place_name: slot.place_name,
        place_address: slot.place_address,
        lat: slot.lat,
        lng: slot.lng,
      },
    }

    if (!slot.rrule) {
      events.push({
        id: slot.id,
        title,
        start: slot.starts_at,
        end: slot.ends_at,
        editable: !slot.is_booked,
        classNames: [slot.is_booked ? BOOKED_CLASS : OPEN_CLASS],
        extendedProps: { ...props, recurring: false, booked: slot.is_booked, occurrenceStart: slot.starts_at },
      })
      continue
    }

    // Recurring: exclude both admin exdates and booked occurrences.
    const exdates = [...slot.exdates.map((d) => new Date(d).toISOString()), ...slotBooked]
    const exLines = exdates.map((d) => `EXDATE:${toICS(d)}`).join('\n')
    const rruleStr = `DTSTART:${toICS(slot.starts_at)}\nRRULE:${slot.rrule}${exLines ? `\n${exLines}` : ''}`
    events.push({
      id: slot.id,
      title,
      rrule: rruleStr,
      duration: durationString(slot.starts_at, slot.ends_at),
      editable: false, // recurring series is edited through the popover, not drag
      classNames: [OPEN_CLASS],
      extendedProps: { ...props, recurring: true, booked: false },
    })

    // Overlay each booked occurrence as a locked single event.
    const durMs = new Date(slot.ends_at).getTime() - new Date(slot.starts_at).getTime()
    for (const occ of slotBooked) {
      events.push({
        id: `${slot.id}:${occ}`,
        title,
        start: occ,
        end: new Date(new Date(occ).getTime() + durMs).toISOString(),
        editable: false,
        classNames: [BOOKED_CLASS],
        extendedProps: { ...props, recurring: true, booked: true, occurrenceStart: occ },
      })
    }
  }

  return events
}
