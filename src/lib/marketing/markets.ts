// The marketing markets (M1-M7) are the primary segmentation. Each maps to a
// legacy `audience` where one exists, so the in-app generator and formulas keep
// working; M5-M7 have no legacy audience and are planned via the Claude Code
// command + Import. Pure data — the single source of truth for ids and labels.

import { MARKET_IDS, type MarketId, type MarketingAudience } from '@/types/database'

export type Market = {
  id: MarketId
  label: string
  audience: MarketingAudience | null
}

export const MARKETS: Record<MarketId, Market> = {
  M1: { id: 'M1', label: 'Undergrad seniors', audience: 'seniors' },
  M2: { id: 'M2', label: 'Greek life', audience: 'sororities' },
  M3: { id: 'M3', label: 'Parents', audience: 'parents' },
  M4: { id: 'M4', label: 'Student orgs & clubs', audience: 'orgs' },
  M5: { id: 'M5', label: "Master's & PhD grads", audience: null },
  M6: { id: 'M6', label: 'International students & families', audience: null },
  M7: { id: 'M7', label: 'Photographers', audience: null },
}

export const MARKET_LIST: readonly Market[] = MARKET_IDS.map((id) => MARKETS[id])

export function isMarketId(value: unknown): value is MarketId {
  return typeof value === 'string' && (MARKET_IDS as readonly string[]).includes(value)
}

// Market for a legacy audience (M1 default). Used while the UI still passes an
// audience; a post can override with its own market.
export function marketIdForAudience(audience: MarketingAudience): MarketId {
  return MARKET_IDS.find((id) => MARKETS[id].audience === audience) ?? 'M1'
}

export function audienceForMarket(id: MarketId): MarketingAudience | null {
  return MARKETS[id].audience
}
