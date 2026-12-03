// Internal learning (step 3). Server-only. No cron, no button, no UI: a human
// pastes the message they sent, the save action records feedback here, and every
// 5th row this may distill learned rules from recent history — but only when a
// model is configured (isModelEnabled); otherwise it's a no-op and the agent
// keeps running on its deterministic path.

import 'server-only'
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { FACTS } from './facts'
import { diffText } from './feedback'
import { isModelEnabled, jsonWithModel } from './model'
import { applyRuleOps, ruleOpsSchema, type Rule } from './rules'

type Service = SupabaseClient<Database>

export type FeedbackOutcome = 'replied' | 'interested' | 'signed_up' | 'declined'
const POSITIVE: FeedbackOutcome[] = ['replied', 'interested', 'signed_up']
const LEARN_EVERY = 5
const RECENT_ROWS = 30

type RecordInput = {
  draftId: string
  leadId: string
  zona: string | null
  originalText: string
  finalText: string
  techniqueTags: string[]
  outcome: FeedbackOutcome | null
}

// Store what was actually sent vs the draft, then maybe learn. Never throws into
// the caller: a feedback/learning failure must not break marking a message sent.
export async function recordSentFeedback(supabase: Service, input: RecordInput): Promise<void> {
  const { diff } = diffText(input.originalText, input.finalText)
  const { error } = await supabase.from('draft_feedback').insert({
    draft_id: input.draftId,
    lead_id: input.leadId,
    zona: input.zona,
    original_text: input.originalText,
    final_text: input.finalText,
    diff,
    technique_tags: input.techniqueTags,
    outcome: input.outcome,
  })
  if (error) {
    console.error('Recording draft feedback failed:', error)
    return
  }

  const { count } = await supabase.from('draft_feedback').select('id', { count: 'exact', head: true })
  if ((count ?? 0) % LEARN_EVERY === 0) await maybeLearnRules(supabase)
}

// Active learned rules, oldest first, as plain strings for the draft prompt.
export async function getActiveRules(supabase: Service): Promise<string[]> {
  const { data } = await supabase
    .from('learned_rules')
    .select('text')
    .eq('status', 'active')
    .order('created_at', { ascending: true })
  return (data ?? []).map((r) => r.text)
}

// Up to 3 example finals for the draft prompt: positive-outcome ones first,
// same zone preferred; fallback to the 3 most recent edited finals.
export async function getExamples(supabase: Service, zona: string | null): Promise<string[]> {
  const { data: positive } = await supabase
    .from('draft_feedback')
    .select('final_text, zona')
    .in('outcome', POSITIVE)
    .order('created_at', { ascending: false })
    .limit(50)

  const ranked = (positive ?? []).sort((a, b) => sameZone(b.zona, zona) - sameZone(a.zona, zona))
  const picked = ranked.slice(0, 3).map((r) => r.final_text)
  if (picked.length === 3) return picked

  const { data: recent } = await supabase
    .from('draft_feedback')
    .select('final_text')
    .neq('diff', '')
    .order('created_at', { ascending: false })
    .limit(3)
  return (recent ?? []).map((r) => r.final_text)
}

function sameZone(a: string | null, b: string | null): number {
  return a && b && a.toLowerCase() === b.toLowerCase() ? 1 : 0
}

// Static, cacheable instruction for the rule distiller.
const LEARN_SYSTEM = [
  'You improve the outreach playbook for GradSnap by distilling SHORT, general rules from how a human edited drafts before sending them.',
  'Each rule is one actionable sentence about tone, structure or framing — never a fact claim.',
  '',
  'FACTS that are fixed (a rule may never contradict these or re-introduce banned language):',
  `- ${FACTS.commission}`,
  `- ${FACTS.timing}`,
  `- ${FACTS.exclusivity}`,
  `- Banned in drafts: ${FACTS.forbidden.join('; ')}.`,
  '',
  'Given recent feedback rows (the draft, the final sent text, the diff, techniques and outcome) and the current rules,',
  'return JSON: {"operations":[...]} where each op is {"op":"add","text":...} or {"op":"edit","id":...,"text":...} or {"op":"retire","id":...}.',
  'Prefer few, high-signal changes. Retire rules the edits keep contradicting. Output ONLY JSON.',
].join('\n')

// Distill rules from the last 30 feedback rows. Model-gated; applies only rules
// that survive validation; logs every change by writing the rules table.
export async function maybeLearnRules(supabase: Service): Promise<void> {
  if (!isModelEnabled()) return

  const { data: feedback } = await supabase
    .from('draft_feedback')
    .select('id, original_text, final_text, diff, technique_tags, outcome')
    .order('created_at', { ascending: false })
    .limit(RECENT_ROWS)
  if (!feedback || feedback.length === 0) return

  const { data: ruleRows } = await supabase
    .from('learned_rules')
    .select('id, text, status, created_at')
    .eq('status', 'active')
    .order('created_at', { ascending: true })
  const current: Rule[] = (ruleRows ?? []).map((r) => ({ id: r.id, text: r.text, status: 'active', created_at: r.created_at }))

  const user = [
    'Current rules:',
    current.length ? current.map((r) => `- [${r.id}] ${r.text}`).join('\n') : '(none)',
    '',
    'Recent feedback (most recent first):',
    JSON.stringify(feedback, null, 2),
  ].join('\n')

  const raw = await jsonWithModel(LEARN_SYSTEM, user)
  if (!raw) return
  const parsed = ruleOpsSchema.safeParse(safeJson(raw))
  if (!parsed.success) {
    console.error('Rule ops failed schema validation:', parsed.error.message)
    return
  }

  const sourceIds = feedback.map((f) => f.id)
  const next = applyRuleOps(current, parsed.data.operations, new Date().toISOString(), () => randomUUID())
  await persistRules(supabase, current, next, sourceIds)
}

// Write only the differences between current and desired rule state.
async function persistRules(supabase: Service, current: Rule[], next: Rule[], sourceIds: string[]): Promise<void> {
  const byId = new Map(current.map((r) => [r.id, r]))
  for (const rule of next) {
    const before = byId.get(rule.id)
    if (!before) {
      await supabase.from('learned_rules').insert({ id: rule.id, text: rule.text, status: rule.status, source_ids: sourceIds })
    } else if (before.text !== rule.text || before.status !== rule.status) {
      await supabase.from('learned_rules').update({ text: rule.text, status: rule.status }).eq('id', rule.id)
    }
  }
}

function safeJson(raw: string): unknown {
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}
