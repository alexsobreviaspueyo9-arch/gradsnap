import { describe, expect, it } from 'vitest'
import { SCORING, scoreLead, type LeadSignals } from './scoring'

const strong: LeadSignals = {
  zona: 'Blacksburg',
  portfolio_quality: 5,
  recent_activity: true,
  specialty_fit: 3,
  audience_size: 5000,
  price_visible: true,
  availability_signals: true,
}

describe('scoreLead', () => {
  it('gives a near-perfect score to a strong local lead', () => {
    const { score, version } = scoreLead(strong)
    expect(score).toBe(100)
    expect(version).toBe(SCORING.version)
  })

  it('scores an empty lead at 0 with an honest reason', () => {
    const { score, reason } = scoreLead({})
    expect(score).toBe(0)
    expect(reason).toBe('no usable signals yet')
  })

  it('rewards closer zones more than far ones', () => {
    const near = scoreLead({ specialty_fit: 3, zona: 'Blacksburg' }).score
    const far = scoreLead({ specialty_fit: 3, zona: 'Roanoke' }).score
    expect(near).toBeGreaterThan(far)
  })

  it('subtracts flag penalties and names them', () => {
    const { score, reason } = scoreLead({ ...strong, flags: { exclusive_wedding: true } })
    expect(score).toBe(100 - SCORING.flagPenalties.exclusive_wedding)
    expect(reason).toContain('exclusive wedding')
  })

  it('never goes below 0 even with every penalty', () => {
    const { score } = scoreLead({
      flags: { exclusive_wedding: true, large_studio: true, other_marketplace: true },
    })
    expect(score).toBe(0)
  })

  it('names the top contributing signals in the reason', () => {
    const { reason } = scoreLead({ specialty_fit: 3, zona: 'Blacksburg', portfolio_quality: 1 })
    expect(reason).toContain('specialty fit')
  })
})
