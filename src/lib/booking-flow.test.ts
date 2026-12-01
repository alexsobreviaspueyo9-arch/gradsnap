import { describe, it, expect } from 'vitest'
import { paymentMode, postBookingDone } from './booking-flow'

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
