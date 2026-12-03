// Photographer ranking, step 1. Pure and server-side only: the client never sees
// scores or signals, only the ordered list this returns. Deterministic for the
// same input (same seed → same order), so browsing is stable within a session/
// day and rotates when the daily seed changes.
//
// Hard filter: a photographer must have a real open slot matching the query and
// must not be hidden. Score = weighted average over the signals that are present
// (rating and response rate are skipped when a photographer has none), plus a
// flat admin boost. Pinned photographers always sort first. Ties break on a
// seeded pseudo-random value so equal scores still get a stable, rotating order.

export type RankWeights = {
  fairness: number // less recent exposure ranks higher
  rating: number // skipped when the photographer has no rating
  responseRate: number // faster replies rank higher; skipped when unknown
  reliability: number // fewer recent cancellations ranks higher
}

export type RankConfig = { weights: RankWeights }

export const DEFAULT_WEIGHTS: RankWeights = {
  fairness: 1,
  rating: 1,
  responseRate: 0.5,
  reliability: 1,
}

export type AdminOverride = { boost?: number; pin?: boolean; hidden?: boolean }

export type RankablePhotographer = {
  id: string
  hasMatchingSlot: boolean // real open slot for the query
  rating: number | null // 0-5 average, null = no reviews
  responseHours: number | null // median hours to first reply, null = unknown
  recentImpressions: number // exposure in the ranking window (fairness)
  recentCancellations: number // late cancellations this season (reliability)
  override?: AdminOverride | null
}

// Min-max normalize to 0..1; neutral 0.5 when every value is equal.
function normalize(values: number[]): (v: number) => number {
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (max === min) return () => 0.5
  return (v) => (v - min) / (max - min)
}

// Deterministic [0,1) from a seed + id (FNV-1a), for the stable random tiebreak.
function seededUnit(seed: string, id: string): number {
  let h = 2166136261
  const s = `${seed}:${id}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

type Scored = { p: RankablePhotographer; score: number; pin: boolean; tiebreak: number }

export function rank(
  photographers: RankablePhotographer[],
  config: RankConfig,
  seed: string
): RankablePhotographer[] {
  // Hard filter: real matching slot, not hidden.
  const eligible = photographers.filter((p) => p.hasMatchingSlot && !p.override?.hidden)
  if (eligible.length === 0) return []

  // Normalizers over the eligible set (fairness/reliability inverted so "less is
  // better" becomes a higher score; faster replies become a higher score).
  const fairnessOf = normalize(eligible.map((p) => p.recentImpressions))
  const reliabilityOf = normalize(eligible.map((p) => p.recentCancellations))
  const responseOf = normalize(eligible.filter((p) => p.responseHours != null).map((p) => p.responseHours as number))

  const w = config.weights
  const scored: Scored[] = eligible.map((p) => {
    const terms: { weight: number; value: number }[] = [
      { weight: w.fairness, value: 1 - fairnessOf(p.recentImpressions) },
      { weight: w.reliability, value: 1 - reliabilityOf(p.recentCancellations) },
    ]
    if (p.rating != null) terms.push({ weight: w.rating, value: p.rating / 5 })
    if (p.responseHours != null) terms.push({ weight: w.responseRate, value: 1 - responseOf(p.responseHours) })

    const totalWeight = terms.reduce((sum, t) => sum + t.weight, 0)
    const weighted = totalWeight > 0 ? terms.reduce((sum, t) => sum + t.weight * t.value, 0) / totalWeight : 0
    const boost = p.override?.boost ?? 0

    return { p, score: weighted + boost, pin: Boolean(p.override?.pin), tiebreak: seededUnit(seed, p.id) }
  })

  scored.sort((a, b) => {
    if (a.pin !== b.pin) return a.pin ? -1 : 1
    if (b.score !== a.score) return b.score - a.score
    return a.tiebreak - b.tiebreak
  })

  return scored.map((s) => s.p)
}
