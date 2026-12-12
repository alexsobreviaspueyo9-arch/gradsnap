// One marketing strategy per market (M1-M7), authored in data/markets/<id>.json
// and read here. Strategies are reference copy for the admin Strategy tab and the
// Claude Code commands; approval lives in the DB (marketing_markets.status), never
// in the file, so the file's own "status" is only the authored default.

import { z } from 'zod'
import { MARKET_IDS, type MarketId } from '@/types/database'
import M1 from '../../../data/markets/M1.json'
import M2 from '../../../data/markets/M2.json'
import M3 from '../../../data/markets/M3.json'
import M4 from '../../../data/markets/M4.json'
import M5 from '../../../data/markets/M5.json'
import M6 from '../../../data/markets/M6.json'
import M7 from '../../../data/markets/M7.json'

export const strategySchema = z.object({
  id: z.enum(MARKET_IDS),
  label: z.string().min(1),
  positioning: z.string().min(1),
  messages: z.array(z.string().min(1)).min(1),
  channels: z.array(z.string().min(1)).min(1),
  promotions: z.array(z.string().min(1)),
  kpis: z.array(z.string().min(1)),
  status: z.enum(['draft', 'approved']),
})

export type MarketStrategy = z.infer<typeof strategySchema>

// Parse at module load so a malformed strategy file fails loudly, not silently.
export const STRATEGIES: Record<MarketId, MarketStrategy> = Object.fromEntries(
  [M1, M2, M3, M4, M5, M6, M7].map((raw) => {
    const s = strategySchema.parse(raw)
    return [s.id, s]
  })
) as Record<MarketId, MarketStrategy>

export function getStrategy(id: MarketId): MarketStrategy {
  return STRATEGIES[id]
}
