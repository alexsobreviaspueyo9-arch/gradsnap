// Lead scoring, section 2. Pure: a 0-100 score from weighted rules, all in the
// one SCORING config below, plus a one-line reason and the config version. No
// network, no DB. The signals are gathered elsewhere (the discovery script's
// Claude pass, incl. vision for portfolio_quality); here we only weigh them.
//
// Bump SCORING.version whenever the weights change, so stored scores say which
// rules produced them.

// The four zones we recruit in, by driving distance from Virginia Tech
// (Blacksburg). Closer = more useful for grad sessions on campus.
const ZONE_DISTANCE_KM: Record<string, number> = {
  Blacksburg: 0,
  Christiansburg: 12,
  Radford: 20,
  Roanoke: 60,
}

export type LeadSignals = {
  zona?: string | null
  // Claude vision rating of up to 5 public portfolio images, 0 (weak) - 5 (strong).
  portfolio_quality?: number | null
  recent_activity?: boolean | null
  // How many of {graduation, portrait, groups} their work clearly covers, 0-3.
  specialty_fit?: number | null
  audience_size?: number | null
  price_visible?: boolean | null
  availability_signals?: boolean | null
  // Reasons they're a poor fit (each subtracts).
  flags?: {
    exclusive_wedding?: boolean
    large_studio?: boolean
    other_marketplace?: boolean
  } | null
}

export type ScoreResult = { score: number; reason: string; version: number }

// Everything about the score lives here. Positive weights sum to 100; flags
// subtract. Each positive rule turns a signal into 0..1 then scales by weight.
export const SCORING = {
  version: 1,
  distanceMaxKm: 60, // at/over this, distance adds nothing
  weights: {
    specialty_fit: 30, // graduation/portrait/groups coverage — matters most
    distance: 20,
    portfolio_quality: 20,
    audience_size: 10,
    recent_activity: 10,
    price_visible: 5,
    availability_signals: 5,
  },
  audienceFull: 5000, // followers at/over this get the full audience weight
  flagPenalties: {
    exclusive_wedding: 40, // weddings-only: unlikely to do grad sessions
    other_marketplace: 20,
    large_studio: 15,
  },
} as const

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n))

// Each rule -> a 0..1 strength. Unknown signals contribute nothing (less info =
// lower priority), rather than guessing.
function strengths(s: LeadSignals): Record<keyof typeof SCORING.weights, number> {
  const km = s.zona != null ? ZONE_DISTANCE_KM[s.zona] : undefined
  return {
    specialty_fit: clamp01((s.specialty_fit ?? 0) / 3),
    distance: km == null ? 0 : clamp01(1 - km / SCORING.distanceMaxKm),
    portfolio_quality: clamp01((s.portfolio_quality ?? 0) / 5),
    audience_size: clamp01((s.audience_size ?? 0) / SCORING.audienceFull),
    recent_activity: s.recent_activity ? 1 : 0,
    price_visible: s.price_visible ? 1 : 0,
    availability_signals: s.availability_signals ? 1 : 0,
  }
}

const LABELS: Record<keyof typeof SCORING.weights, string> = {
  specialty_fit: 'specialty fit',
  distance: 'close by',
  portfolio_quality: 'strong portfolio',
  audience_size: 'audience',
  recent_activity: 'recently active',
  price_visible: 'prices shown',
  availability_signals: 'availability shown',
}

export function scoreLead(signals: LeadSignals): ScoreResult {
  const str = strengths(signals)
  let total = 0
  const earned: { key: keyof typeof SCORING.weights; points: number }[] = []
  for (const key of Object.keys(SCORING.weights) as (keyof typeof SCORING.weights)[]) {
    const points = str[key] * SCORING.weights[key]
    total += points
    if (points > 0) earned.push({ key, points })
  }

  const penalties: string[] = []
  for (const [flag, penalty] of Object.entries(SCORING.flagPenalties)) {
    if (signals.flags?.[flag as keyof NonNullable<LeadSignals['flags']>]) {
      total -= penalty
      penalties.push(flag.replace(/_/g, ' '))
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(total)))
  const top = earned
    .sort((a, b) => b.points - a.points)
    .slice(0, 2)
    .map((e) => LABELS[e.key])
  const reasonParts: string[] = []
  if (top.length) reasonParts.push(top.join(' + '))
  if (penalties.length) reasonParts.push(`minus ${penalties.join(', ')}`)
  const reason = reasonParts.join('; ') || 'no usable signals yet'

  return { score, reason, version: SCORING.version }
}
