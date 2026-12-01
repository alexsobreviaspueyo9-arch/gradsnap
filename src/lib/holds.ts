// Slot holds: a client reserves a slot for HOLD_MINUTES while they pay. The DB
// (hold_slot / release_hold RPCs) is the source of truth; these pure helpers
// mirror its rules for the UI and tests.

export const HOLD_MINUTES = 10

export type SlotStatus = 'open' | 'held' | 'booked'

export type HoldFields = {
  is_booked: boolean
  held_by: string | null
  held_until: string | null // ISO
}

// Whether a hold is still active at `now`.
export function holdActive(heldUntil: string | null, now: Date = new Date()): boolean {
  if (!heldUntil) return false
  return new Date(heldUntil).getTime() > now.getTime()
}

// Status of a slot for a given viewer: a slot held by someone else is not
// bookable; a slot the viewer holds (or that isn't held) counts as open.
export function slotStatus(
  slot: HoldFields,
  viewerId: string | null,
  now: Date = new Date()
): SlotStatus {
  if (slot.is_booked) return 'booked'
  if (holdActive(slot.held_until, now) && slot.held_by !== viewerId) return 'held'
  return 'open'
}

export function isReservable(slot: HoldFields, viewerId: string | null, now: Date = new Date()): boolean {
  return slotStatus(slot, viewerId, now) === 'open'
}

// New hold expiry from a start instant.
export function holdExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + HOLD_MINUTES * 60_000)
}
