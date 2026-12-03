import { describe, it, expect } from 'vitest'
import { paymentMode, postBookingDone, canHoldSlot, canClaimSlot, type SlotLock } from './booking-flow'

describe('paymentMode', () => {
  it('uses Stripe checkout when payments are enabled', () => {
    expect(paymentMode({ paymentsEnabled: true, simulate: false, isProduction: true })).toBe('checkout')
  })

  it('simulates only outside production when the dev flag is set', () => {
    expect(paymentMode({ paymentsEnabled: false, simulate: true, isProduction: false })).toBe('simulate')
    // NEVER simulate in production.
    expect(paymentMode({ paymentsEnabled: false, simulate: true, isProduction: true })).toBe('disabled')
  })

  it('is disabled when payments are off and no simulator', () => {
    expect(paymentMode({ paymentsEnabled: false, simulate: false, isProduction: false })).toBe('disabled')
  })
})

describe('postBookingDone (idempotency)', () => {
  it('is done once an auto message exists', () => {
    expect(postBookingDone(0)).toBe(false)
    expect(postBookingDone(1)).toBe(true)
    expect(postBookingDone(2)).toBe(true)
  })
})

describe('no double booking (hold/claim invariant)', () => {
  const NOW = 1_000_000

  it('blocks a second client from holding a slot already held', () => {
    const held: SlotLock = { isBooked: false, heldBy: 'alice', heldUntil: NOW + 60_000 }
    expect(canHoldSlot(held, 'bob', NOW)).toBe(false)
    expect(canHoldSlot(held, 'alice', NOW)).toBe(true) // the holder may re-hold
  })

  it('lets a new client hold once a hold has expired', () => {
    const expired: SlotLock = { isBooked: false, heldBy: 'alice', heldUntil: NOW - 1 }
    expect(canHoldSlot(expired, 'bob', NOW)).toBe(true)
  })

  it('two concurrent reservations never both book the same slot', () => {
    // Serialized by the SQL row lock: Alice holds, Bob is blocked, Alice books,
    // Bob can no longer claim it.
    const slot: SlotLock = { isBooked: false, heldBy: null, heldUntil: null }

    expect(canHoldSlot(slot, 'alice', NOW)).toBe(true)
    slot.heldBy = 'alice'
    slot.heldUntil = NOW + 900_000

    expect(canHoldSlot(slot, 'bob', NOW)).toBe(false)

    expect(canClaimSlot(slot)).toBe(true)
    slot.isBooked = true // Alice's booking commits

    expect(canClaimSlot(slot)).toBe(false) // Bob cannot double-book
    expect(canHoldSlot(slot, 'bob', NOW)).toBe(false)
  })
})
