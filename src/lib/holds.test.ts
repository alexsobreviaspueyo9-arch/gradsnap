import { describe, it, expect } from 'vitest'
import { holdActive, slotStatus, isReservable, holdExpiry, HOLD_MINUTES } from './holds'

const T0 = new Date('2027-05-10T12:00:00Z')
const soon = new Date('2027-05-10T12:05:00Z').toISOString()
const past = new Date('2027-05-10T11:50:00Z').toISOString()

describe('holds', () => {
  it('holdActive is true only before the expiry', () => {
    expect(holdActive(soon, T0)).toBe(true)
    expect(holdActive(past, T0)).toBe(false)
    expect(holdActive(null, T0)).toBe(false)
  })

  it('a booked slot is always booked', () => {
    expect(slotStatus({ is_booked: true, held_by: null, held_until: null }, 'me', T0)).toBe('booked')
  })

  it('a slot held by someone else is held (not reservable); mine or expired is open', () => {
    expect(slotStatus({ is_booked: false, held_by: 'other', held_until: soon }, 'me', T0)).toBe('held')
    expect(isReservable({ is_booked: false, held_by: 'other', held_until: soon }, 'me', T0)).toBe(false)
    // My own active hold still counts as open (I can complete it).
    expect(slotStatus({ is_booked: false, held_by: 'me', held_until: soon }, 'me', T0)).toBe('open')
    // An expired hold frees the slot.
    expect(slotStatus({ is_booked: false, held_by: 'other', held_until: past }, 'me', T0)).toBe('open')
    // No hold at all.
    expect(isReservable({ is_booked: false, held_by: null, held_until: null }, 'me', T0)).toBe(true)
  })

  it('holdExpiry is HOLD_MINUTES after the start', () => {
    expect(holdExpiry(T0).getTime()).toBe(T0.getTime() + HOLD_MINUTES * 60_000)
  })
})
