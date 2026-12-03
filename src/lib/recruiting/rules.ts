// Learned rules: pure logic for the learning step. The runner (learning-runner)
// loads rules from the DB, asks the model for operations, then uses these to
// decide which survive. No DB, no network here — all testable.

import { z } from 'zod'
import { validateDraft } from './facts'
import { buildDraft } from './messages'

export const MAX_ACTIVE_RULES = 12

export type RuleStatus = 'active' | 'retired'
export type Rule = {
  id: string
  text: string
  status: RuleStatus
  created_at: string
}

// What the model is allowed to return. Discriminated so each op is well-formed.
export const ruleOpsSchema = z.object({
  operations: z
    .array(
      z.discriminatedUnion('op', [
        z.object({ op: z.literal('add'), text: z.string().min(4).max(200) }),
        z.object({ op: z.literal('edit'), id: z.string().min(1), text: z.string().min(4).max(200) }),
        z.object({ op: z.literal('retire'), id: z.string().min(1) }),
      ])
    )
    .max(10),
})
export type RuleOps = z.infer<typeof ruleOpsSchema>
export type RuleOp = RuleOps['operations'][number]

// Three fixed sample drafts the candidate rules are sanity-checked against.
const SAMPLE_DRAFTS = (['A', 'B'] as const).flatMap((variant) =>
  (['email', 'instagram'] as const).slice(0, variant === 'A' ? 2 : 1).map(
    (channel) =>
      buildDraft({
        name: 'Sample',
        note: 'your campus graduation sessions',
        channel,
        variant,
        config: { senderName: 'GradSnap', senderAddress: 'Blacksburg, VA', signupLink: 'https://gradsnap.app/fotografos' },
      }).body
  )
)

// A rule must not re-introduce forbidden language or contradict a fixed FACT
// (commission is 15%, bookings open Feb 22, non-exclusive, no "free").
export function ruleContradictsFacts(text: string): boolean {
  const t = text.toLowerCase()
  if (/\bfree\b/.test(t)) return true
  if (/\b(?:0|zero)\s*%?\s*commission\b|\bno commission\b/.test(t)) return true
  if (/\bexclusiv/.test(t)) return true
  if (/\b(?:guarantee|promise)\b.*\b(?:client|booking|volume|student)/.test(t)) return true
  // A commission figure other than 15%.
  if (/commission/.test(t) && /\b(?:5|10|12|20|25|30|40|50)\s*%/.test(t)) return true
  // A bookings date other than February 22.
  if (/bookings?\b.*\b(?:open|start|launch)/.test(t) && /\b(?:january|march|april|may|june|2026)\b/.test(t)) return true
  return false
}

// Safe to apply: doesn't contradict FACTS and keeps the sample drafts valid.
export function ruleIsSafe(text: string): boolean {
  if (ruleContradictsFacts(text)) return false
  return SAMPLE_DRAFTS.every((d) => validateDraft(d).ok)
}

// Apply the model's operations to the current rules, dropping unsafe adds/edits,
// then cap active rules at MAX_ACTIVE_RULES by retiring the oldest. `now` and
// `newId` keep it pure/deterministic for tests.
export function applyRuleOps(
  current: Rule[],
  ops: RuleOp[],
  now: string,
  newId: () => string
): Rule[] {
  let rules = current.map((r) => ({ ...r }))

  for (const op of ops) {
    if (op.op === 'add') {
      if (ruleIsSafe(op.text)) rules.push({ id: newId(), text: op.text, status: 'active', created_at: now })
    } else if (op.op === 'edit') {
      rules = rules.map((r) => (r.id === op.id && ruleIsSafe(op.text) ? { ...r, text: op.text, status: 'active' } : r))
    } else {
      rules = rules.map((r) => (r.id === op.id ? { ...r, status: 'retired' } : r))
    }
  }

  return enforceActiveCap(rules)
}

// Retire the oldest active rules beyond the cap (by created_at, then id).
export function enforceActiveCap(rules: Rule[]): Rule[] {
  const active = rules
    .filter((r) => r.status === 'active')
    .sort((a, b) => (a.created_at === b.created_at ? a.id.localeCompare(b.id) : a.created_at.localeCompare(b.created_at)))
  const retireIds = new Set(active.slice(0, Math.max(0, active.length - MAX_ACTIVE_RULES)).map((r) => r.id))
  return rules.map((r) => (retireIds.has(r.id) ? { ...r, status: 'retired' } : r))
}
