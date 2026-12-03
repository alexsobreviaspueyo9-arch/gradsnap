import { describe, expect, it } from 'vitest'
import {
  applyRuleOps,
  enforceActiveCap,
  ruleContradictsFacts,
  ruleIsSafe,
  MAX_ACTIVE_RULES,
  type Rule,
} from './rules'

function rule(i: number): Rule {
  return {
    id: `r${i}`,
    text: `Rule ${i}: open with a specific genuine compliment`,
    status: 'active',
    created_at: `2026-01-${String(i).padStart(2, '0')}T00:00:00Z`,
  }
}

describe('ruleContradictsFacts', () => {
  it('rejects banned language and wrong facts', () => {
    expect(ruleContradictsFacts('Tell them it is free to join')).toBe(true)
    expect(ruleContradictsFacts('Mention our 0% commission')).toBe(true)
    expect(ruleContradictsFacts('Say the commission is 10%')).toBe(true)
    expect(ruleContradictsFacts('Offer an exclusive deal')).toBe(true)
    expect(ruleContradictsFacts('Guarantee more bookings for them')).toBe(true)
  })

  it('accepts a safe tone/structure rule', () => {
    expect(ruleContradictsFacts('Open with a specific compliment about their recent work')).toBe(false)
    expect(ruleContradictsFacts('Keep the ask to a single short question')).toBe(false)
  })
})

describe('ruleIsSafe', () => {
  it('rejects a FACTS-contradicting rule', () => {
    expect(ruleIsSafe('Promise them more clients')).toBe(false)
  })

  it('accepts a safe rule', () => {
    expect(ruleIsSafe('Lead with the with-vs-without comparison')).toBe(true)
  })
})

describe('active rule cap', () => {
  it('enforceActiveCap retires the oldest active beyond the cap', () => {
    const rules = Array.from({ length: MAX_ACTIVE_RULES + 1 }, (_, i) => rule(i + 1))
    const capped = enforceActiveCap(rules)
    expect(capped.filter((r) => r.status === 'active')).toHaveLength(MAX_ACTIVE_RULES)
    expect(capped.find((r) => r.id === 'r1')?.status).toBe('retired')
  })

  it('applyRuleOps keeps active rules at the cap after an add', () => {
    const rules = Array.from({ length: MAX_ACTIVE_RULES }, (_, i) => rule(i + 1))
    const next = applyRuleOps(
      rules,
      [{ op: 'add', text: 'Keep the ask to one short question' }],
      '2026-02-01T00:00:00Z',
      () => 'new'
    )
    expect(next.filter((r) => r.status === 'active')).toHaveLength(MAX_ACTIVE_RULES)
    expect(next.find((r) => r.id === 'r1')?.status).toBe('retired')
    expect(next.find((r) => r.id === 'new')?.status).toBe('active')
  })

  it('applyRuleOps drops an unsafe add', () => {
    const next = applyRuleOps([], [{ op: 'add', text: 'Tell them joining is free' }], 'now', () => 'x')
    expect(next).toHaveLength(0)
  })

  it('applyRuleOps retires by id', () => {
    const next = applyRuleOps([rule(1), rule(2)], [{ op: 'retire', id: 'r2' }], 'now', () => 'x')
    expect(next.find((r) => r.id === 'r2')?.status).toBe('retired')
    expect(next.find((r) => r.id === 'r1')?.status).toBe('active')
  })
})
