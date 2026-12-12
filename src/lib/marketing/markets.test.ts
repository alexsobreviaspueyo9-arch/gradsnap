import { describe, expect, it } from 'vitest'
import { MARKET_IDS, MARKETING_AUDIENCES } from '@/types/database'
import { MARKETS, MARKET_LIST, isMarketId, marketIdForAudience, audienceForMarket } from './markets'

describe('markets registry', () => {
  it('has all seven markets with labels', () => {
    expect(MARKET_LIST).toHaveLength(7)
    expect(MARKET_IDS).toEqual(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'])
    for (const id of MARKET_IDS) expect(MARKETS[id].label.length).toBeGreaterThan(0)
  })

  it('maps every legacy audience to exactly one market and back', () => {
    for (const audience of MARKETING_AUDIENCES) {
      const id = marketIdForAudience(audience)
      expect(audienceForMarket(id)).toBe(audience)
    }
  })

  it('defaults seniors to M1 and leaves M5-M7 without a legacy audience', () => {
    expect(marketIdForAudience('seniors')).toBe('M1')
    expect(audienceForMarket('M5')).toBeNull()
    expect(audienceForMarket('M7')).toBeNull()
  })

  it('isMarketId guards unknown values', () => {
    expect(isMarketId('M3')).toBe(true)
    expect(isMarketId('M9')).toBe(false)
    expect(isMarketId(3)).toBe(false)
  })
})
