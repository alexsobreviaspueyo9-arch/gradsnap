import { describe, expect, it } from 'vitest'
import { computeMetrics, type MetricsInput } from './metrics'
import type { FunnelStage } from './funnel'

function input(over: Partial<MetricsInput> = {}): MetricsInput {
  return {
    leads: [],
    stages: {},
    sentMessages: [],
    repliedLeadIds: new Set(),
    objections: [],
    ...over,
  }
}

describe('computeMetrics', () => {
  it('counts each lead under its furthest funnel stage', () => {
    const stages: Record<string, FunnelStage> = { a: 'found', b: 'sent', c: 'account' }
    const m = computeMetrics(input({ leads: [{ id: 'a', score: 10, sources: ['csv'] }, { id: 'b', score: 50, sources: ['csv'] }, { id: 'c', score: 80, sources: ['web_search'] }], stages }))
    expect(m.funnel.find((f) => f.stage === 'found')?.count).toBe(1)
    expect(m.funnel.find((f) => f.stage === 'account')?.count).toBe(1)
  })

  it('computes contacted and account actuals against targets', () => {
    const stages: Record<string, FunnelStage> = { a: 'sent', b: 'account', c: 'found' }
    const m = computeMetrics(input({ leads: ['a', 'b', 'c'].map((id) => ({ id, score: 0, sources: ['csv'] })), stages }))
    expect(m.contacted.actual).toBe(2) // sent + account both count as contacted
    expect(m.accounts.actual).toBe(1)
    expect(m.contacted.targets[0]).toMatchObject({ count: 30, met: false })
  })

  it('computes A/B reply rates from sent messages and replies', () => {
    const m = computeMetrics(
      input({
        leads: [{ id: 'a', score: 0, sources: ['csv'] }, { id: 'b', score: 0, sources: ['csv'] }],
        sentMessages: [{ lead_id: 'a', variant: 'A' }, { lead_id: 'b', variant: 'B' }],
        repliedLeadIds: new Set(['a']),
      })
    )
    expect(m.variants.find((v) => v.variant === 'A')).toMatchObject({ sent: 1, replied: 1, rate: 1 })
    expect(m.variants.find((v) => v.variant === 'B')).toMatchObject({ sent: 1, replied: 0, rate: 0 })
  })

  it('ranks objections by frequency', () => {
    const m = computeMetrics(input({ objections: [{ tag: 'commission' }, { tag: 'time' }, { tag: 'commission' }] }))
    expect(m.topObjections[0]).toEqual({ tag: 'commission', count: 2 })
  })

  it('splits conversion by source', () => {
    const stages: Record<string, FunnelStage> = { a: 'account', b: 'found' }
    const m = computeMetrics(input({ leads: [{ id: 'a', score: 0, sources: ['web_search'] }, { id: 'b', score: 0, sources: ['csv'] }], stages }))
    expect(m.bySource.find((s) => s.label === 'web_search')).toMatchObject({ total: 1, accounts: 1 })
    expect(m.bySource.find((s) => s.label === 'csv')).toMatchObject({ total: 1, accounts: 0 })
  })
})
