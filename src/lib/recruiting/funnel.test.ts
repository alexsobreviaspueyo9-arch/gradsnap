import { describe, expect, it } from 'vitest'
import { funnelStage, type Activation } from './funnel'

const noActivation: Activation = {
  hasAccount: false,
  profileComplete: false,
  stripeReady: false,
  calendarOpen: false,
  firstBooking: false,
}

describe('funnelStage', () => {
  it('is "found" for a brand-new lead', () => {
    expect(funnelStage({ estado: 'encontrado', hasDraft: false, hasSent: false, activation: null })).toBe('found')
  })

  it('is "drafted" once drafts exist', () => {
    expect(funnelStage({ estado: 'encontrado', hasDraft: true, hasSent: false, activation: null })).toBe('drafted')
  })

  it('is "sent" when a message went out', () => {
    expect(funnelStage({ estado: 'contactado', hasDraft: true, hasSent: true, activation: null })).toBe('sent')
  })

  it('is "replied" when the lead replied', () => {
    expect(funnelStage({ estado: 'respondio', hasDraft: true, hasSent: true, activation: noActivation })).toBe('replied')
  })

  it('reports the furthest derived stage reached', () => {
    expect(
      funnelStage({
        estado: 'cuenta_creada',
        hasDraft: true,
        hasSent: true,
        activation: { ...noActivation, hasAccount: true, profileComplete: true, calendarOpen: true },
      })
    ).toBe('calendar_open')
  })

  it('reaches first_booking regardless of a skipped outreach step', () => {
    expect(
      funnelStage({
        estado: 'encontrado',
        hasDraft: false,
        hasSent: false,
        activation: { ...noActivation, hasAccount: true, firstBooking: true },
      })
    ).toBe('first_booking')
  })
})
