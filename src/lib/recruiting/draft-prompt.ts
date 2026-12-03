// The draft prompt, split so the static part is prompt-cached. Pure (no DB, no
// network): builds the strings the model is called with. Only used when a model
// is configured; the deterministic template in messages.ts is the fallback.

import { FACTS } from './facts'

export type DraftPromptLead = {
  name: string
  note?: string | null
  city?: string | null
  specialty?: string | null
  channel: 'email' | 'instagram'
  techniques: string[]
}

// Static instruction block. Grounded in FACTS; cached across calls.
export const DRAFT_SYSTEM = [
  'You write a single first-contact outreach message for GradSnap to a local photographer.',
  'A human reviews and sends it by hand; you never send anything.',
  '',
  'FACTS (the only things you may claim — never add to them, never contradict them):',
  `- ${FACTS.whatItIs}`,
  `- ${FACTS.commission}`,
  `- ${FACTS.cost}`,
  `- ${FACTS.timing}`,
  `- ${FACTS.exclusivity}`,
  '',
  'SHAPE: 90-160 words, plain English, warm but not salesy. Center the message on a',
  'with-vs-without comparison: WITHOUT GradSnap they reach graduating students only through',
  'their own marketing; WITH GradSnap they get one more listing aimed at VT grads on top of',
  'everything they already do, with booking, chat and scheduling handled — nothing replaced,',
  'they keep all their own clients and channels. If they already market themselves, GradSnap',
  'is one more market on top. Make one small ask (a short call or a look at the platform).',
  '',
  'NEVER: ' + FACTS.forbidden.join('; ') + '. Never promise volume or demand.',
  '',
  'Output ONLY the message body — no subject line, no signature, no footer.',
].join('\n')

// Per-call variable part: this lead, the active learned rules, and up to 3
// example finals to imitate in tone (not to copy).
export function draftUserPrompt(lead: DraftPromptLead, rules: string[], examples: string[]): string {
  const parts: string[] = [
    `Lead: ${lead.name}`,
    lead.specialty ? `Specialty: ${lead.specialty}` : '',
    lead.city ? `City: ${lead.city}` : '',
    lead.note ? `Why they fit (use for a specific, genuine compliment): ${lead.note}` : '',
    `Channel: ${lead.channel}`,
    `Lean on these techniques (1-2, no pressure): ${lead.techniques.join(', ')}`,
  ].filter(Boolean)

  if (rules.length > 0) {
    parts.push('', 'Active rules learned from past edits (follow them):', ...rules.map((r) => `- ${r}`))
  }
  if (examples.length > 0) {
    parts.push('', 'Examples of messages that worked (imitate the tone, do not copy):', ...examples.map((e, i) => `Example ${i + 1}:\n${e}`))
  }
  parts.push('', 'Write the message now.')
  return parts.join('\n')
}
