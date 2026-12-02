// Recruiting metrics, section 5. Pure: funnel counts and conversion by source,
// variant and score band, plus progress against the launch targets. No network,
// no DB — the caller passes already-loaded rows.

import { FUNNEL_STAGES, type FunnelStage } from '@/lib/recruiting/funnel'
import type { LeadSource, MessageVariant } from '@/types/database'

// Launch targets (dates are America/New_York calendar days).
export const CONTACTED_TARGETS = [
  { by: '2026-12-18', count: 30 },
  { by: '2027-01-29', count: 80 },
  { by: '2027-02-26', count: 150 },
  { by: '2027-03-31', count: 250 },
] as const

export const ACCOUNT_TARGETS = [
  { by: '2027-01-22', count: 6 },
  { by: '2027-02-26', count: 15 },
  { by: '2027-04-15', count: 30 },
] as const

export const SCORE_BANDS = [
  { label: '75-100', min: 75 },
  { label: '50-74', min: 50 },
  { label: '25-49', min: 25 },
  { label: '0-24', min: 0 },
] as const

const stageIndex = (s: FunnelStage): number => FUNNEL_STAGES.indexOf(s)
const CONTACTED_AT = stageIndex('sent')
const ACCOUNT_AT = stageIndex('account')

export type MetricsInput = {
  leads: { id: string; score: number | null; sources: LeadSource[] }[]
  stages: Record<string, FunnelStage>
  sentMessages: { lead_id: string; variant: MessageVariant }[]
  repliedLeadIds: Set<string>
  objections: { tag: string }[]
}

export type Conversion = { label: string; total: number; contacted: number; accounts: number }
export type VariantStat = { variant: MessageVariant; sent: number; replied: number; rate: number }
export type TargetProgress = { by: string; count: number; actual: number; met: boolean }

export type Metrics = {
  funnel: { stage: FunnelStage; count: number }[]
  bySource: Conversion[]
  byScoreBand: Conversion[]
  variants: VariantStat[]
  topObjections: { tag: string; count: number }[]
  contacted: { actual: number; targets: TargetProgress[] }
  accounts: { actual: number; targets: TargetProgress[] }
}

function reached(stage: FunnelStage | undefined, atLeast: number): boolean {
  return stage != null && stageIndex(stage) >= atLeast
}

function conversionFor(label: string, leadIds: string[], stages: Record<string, FunnelStage>): Conversion {
  let contacted = 0
  let accounts = 0
  for (const id of leadIds) {
    const stage = stages[id]
    if (reached(stage, CONTACTED_AT)) contacted += 1
    if (reached(stage, ACCOUNT_AT)) accounts += 1
  }
  return { label, total: leadIds.length, contacted, accounts }
}

export function computeMetrics(input: MetricsInput): Metrics {
  const { leads, stages } = input

  // Funnel counts: each lead's furthest stage.
  const funnelCount = new Map<FunnelStage, number>(FUNNEL_STAGES.map((s) => [s, 0]))
  for (const l of leads) {
    const s = stages[l.id] ?? 'found'
    funnelCount.set(s, (funnelCount.get(s) ?? 0) + 1)
  }

  // By source (a lead with several sources counts under each).
  const bySourceIds = new Map<LeadSource, string[]>()
  for (const l of leads) {
    for (const src of l.sources.length ? l.sources : (['manual'] as LeadSource[])) {
      const list = bySourceIds.get(src) ?? []
      list.push(l.id)
      bySourceIds.set(src, list)
    }
  }

  // By score band.
  const byBand: Conversion[] = SCORE_BANDS.map((band, i) => {
    const max = i === 0 ? 100 : SCORE_BANDS[i - 1].min - 1
    const ids = leads.filter((l) => (l.score ?? 0) >= band.min && (l.score ?? 0) <= max).map((l) => l.id)
    return conversionFor(band.label, ids, stages)
  })

  // Variant A/B: distinct leads sent each variant, and how many replied.
  const sentByVariant = new Map<MessageVariant, Set<string>>()
  for (const m of input.sentMessages) {
    const set = sentByVariant.get(m.variant) ?? new Set<string>()
    set.add(m.lead_id)
    sentByVariant.set(m.variant, set)
  }
  const variants: VariantStat[] = (['A', 'B'] as MessageVariant[]).map((variant) => {
    const sentIds = sentByVariant.get(variant) ?? new Set<string>()
    const replied = [...sentIds].filter((id) => input.repliedLeadIds.has(id)).length
    return { variant, sent: sentIds.size, replied, rate: sentIds.size ? replied / sentIds.size : 0 }
  })

  // Top objections.
  const objCount = new Map<string, number>()
  for (const o of input.objections) objCount.set(o.tag, (objCount.get(o.tag) ?? 0) + 1)
  const topObjections = [...objCount.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)

  const contactedActual = leads.filter((l) => reached(stages[l.id], CONTACTED_AT)).length
  const accountActual = leads.filter((l) => reached(stages[l.id], ACCOUNT_AT)).length
  const progress = (actual: number, targets: readonly { by: string; count: number }[]): TargetProgress[] =>
    targets.map((t) => ({ by: t.by, count: t.count, actual, met: actual >= t.count }))

  return {
    funnel: FUNNEL_STAGES.map((stage) => ({ stage, count: funnelCount.get(stage) ?? 0 })),
    bySource: [...bySourceIds.entries()].map(([src, ids]) => conversionFor(src, ids, stages)),
    byScoreBand: byBand,
    variants,
    topObjections,
    contacted: { actual: contactedActual, targets: progress(contactedActual, CONTACTED_TARGETS) },
    accounts: { actual: accountActual, targets: progress(accountActual, ACCOUNT_TARGETS) },
  }
}
