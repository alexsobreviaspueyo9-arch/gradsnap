// Server-side ranking assembly. Gathers the signals rank() needs from the
// admin-only tables (config, exposure events, overrides) using the service-role
// client, then returns ONLY the ordered photographer ids + the config version
// used. The client never receives scores or signals.

import 'server-only'
import { createServiceClient } from '@/lib/supabase/service'
import type { CardStats } from '@/lib/photographer-cards'
import { rank, DEFAULT_WEIGHTS, type RankablePhotographer, type RankConfig } from './score'
import { lateCancellationCounts } from './reliability'

const EXPOSURE_WINDOW_DAYS = 30

export type RankingResult = { order: string[]; version: number }

// The active weights config (highest version), or the built-in default.
export async function activeConfig(
  service: ReturnType<typeof createServiceClient>
): Promise<{ config: RankConfig; version: number }> {
  const { data } = await service
    .from('ranking_config')
    .select('weights, version')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data ? { config: { weights: data.weights }, version: data.version } : { config: { weights: DEFAULT_WEIGHTS }, version: 0 }
}

// Order the given photographers for this viewer/day. `cardStats` carries rating +
// response hours; late-cancellation counts (the reliability signal) are read from
// the bookings table so rank() penalises recently-unreliable photographers.
export async function assembleRanking(params: {
  photographerIds: string[]
  cardStats: Record<string, CardStats>
  seed: string
}): Promise<RankingResult> {
  const ids = [...new Set(params.photographerIds)]
  if (ids.length === 0) return { order: [], version: 0 }

  const service = createServiceClient()
  const [{ config, version }, impressions, overrides, cancellations] = await Promise.all([
    activeConfig(service),
    recentImpressions(service, ids),
    adminOverrides(service, ids),
    lateCancellationCounts(service, ids),
  ])

  const photographers: RankablePhotographer[] = ids.map((id) => ({
    id,
    hasMatchingSlot: true, // only ids with a real open slot are passed in
    rating: params.cardStats[id]?.ratingAvg ?? null,
    responseHours: params.cardStats[id]?.responseHours ?? null,
    recentImpressions: impressions[id] ?? 0,
    recentCancellations: cancellations[id] ?? 0,
    override: overrides[id] ?? null,
  }))

  return { order: rank(photographers, config, params.seed).map((p) => p.id), version }
}

async function recentImpressions(
  service: ReturnType<typeof createServiceClient>,
  ids: string[]
): Promise<Record<string, number>> {
  const since = new Date(Date.now() - EXPOSURE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data } = await service
    .from('ranking_events')
    .select('photographer_id')
    .eq('event', 'impression')
    .gte('created_at', since)
    .in('photographer_id', ids)
  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    if (row.photographer_id) counts[row.photographer_id] = (counts[row.photographer_id] ?? 0) + 1
  }
  return counts
}

async function adminOverrides(
  service: ReturnType<typeof createServiceClient>,
  ids: string[]
): Promise<Record<string, RankablePhotographer['override']>> {
  const { data } = await service.from('photographer_profiles').select('id, admin_override').in('id', ids)
  const map: Record<string, RankablePhotographer['override']> = {}
  for (const row of data ?? []) map[row.id] = row.admin_override ?? null
  return map
}
