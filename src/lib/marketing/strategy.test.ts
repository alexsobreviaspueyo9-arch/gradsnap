import { describe, it, expect } from 'vitest'
import { MARKET_IDS } from '@/types/database'
import { STRATEGIES, getStrategy, strategySchema } from './strategy'

describe('market strategies', () => {
  it('has a parsed strategy for every market id', () => {
    for (const id of MARKET_IDS) {
      expect(STRATEGIES[id]).toBeDefined()
      expect(STRATEGIES[id].id).toBe(id)
      expect(() => strategySchema.parse(STRATEGIES[id])).not.toThrow()
    }
  })

  it('getStrategy returns the matching market', () => {
    expect(getStrategy('M1').label).toBe('Undergrad seniors')
    expect(getStrategy('M7').id).toBe('M7')
  })

  it('every strategy has at least one message and channel', () => {
    for (const id of MARKET_IDS) {
      expect(STRATEGIES[id].messages.length).toBeGreaterThan(0)
      expect(STRATEGIES[id].channels.length).toBeGreaterThan(0)
    }
  })
})
