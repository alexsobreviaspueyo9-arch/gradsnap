// Recruiting draft quality, step 1. The single source of truth for what an
// outreach message may claim, plus a validator that rejects drafts which over-
// promise or miss the required shape. Pure (no LLM, no DB): used both by the
// deterministic template and, when a model is configured, as the facts block in
// the draft prompt and the guard on model-written drafts and learned rules.

// Everything a message is allowed to say. Nothing outside this may be invented.
export const FACTS = {
  commission:
    'GradSnap takes 15% only on bookings it brings. A photographer pays nothing on their own clients. The client pays a 6% service fee (minimum $6).',
  cost: 'There is no signup fee and no monthly fee; creating a profile costs nothing.',
  timing:
    'Bookings are planned to open February 22, 2027. Payments run through Stripe once the company is formed; no payment date is set yet.',
  exclusivity:
    'Non-exclusive: photographers keep all their own clients, channels and marketing. GradSnap is one more channel on top, not a replacement. (TODO confirm with Anthony.)',
  whatItIs:
    'GradSnap is a marketplace connecting Virginia Tech graduating students with local photographers for campus-landmark graduation sessions. The photographer sets the price and calendar; booking, chat and scheduling happen in the platform.',
  // Claims a draft must never make, in plain words (also enforced by regex below).
  forbidden: [
    'promising clients, bookings or any volume',
    'demand numbers (how many students, grads or bookings to expect)',
    'testimonials or social proof',
    'fake urgency or scarcity',
    'the word "free", "free launch" or "0% commission"',
    'exclusivity claims',
  ],
} as const

export type DraftValidation = { ok: boolean; reasons: string[] }

// Over-promises and banned language. Each hit is a reason the draft fails.
const FORBIDDEN: { tag: string; re: RegExp }[] = [
  { tag: 'volume_promise', re: /\b(guarantee[ds]?|we'?ll bring you|you'?ll get|fill(?:ing)? your calendar|flood of|plenty of (?:clients|bookings)|more (?:clients|bookings) for you)\b/i },
  { tag: 'demand_numbers', re: /\b\d+\s*(?:\+\s*)?(?:clients|bookings|students|grads|graduates|photographers|sessions|leads)\b/i },
  { tag: 'social_proof', re: /\b(?:photographers love|everyone'?s|trusted by|join \d+|others are (?:already )?(?:signing|joining)|most photographers (?:are|have))\b/i },
  { tag: 'fake_urgency', re: /\b(?:act now|limited (?:spots|time|slots)|spots (?:are )?filling|only today|last chance|don'?t miss|hurry)\b/i },
  { tag: 'free', re: /\bfree\b/i },
  { tag: 'zero_commission', re: /\b(?:0\s*%|zero)\s*commission\b|\bno commission\b/i },
  { tag: 'exclusivity', re: /\b(?:exclusive|exclusively|only platform|the only place)\b/i },
]

// A valid first-contact draft says what GradSnap is, frames a with-vs-without
// comparison, and makes one small ask.
export function validateDraft(text: string): DraftValidation {
  const t = (text ?? '').trim()
  const reasons: string[] = []

  for (const { tag, re } of FORBIDDEN) {
    if (re.test(t)) reasons.push(`forbidden:${tag}`)
  }

  const describesGradSnap =
    /gradsnap/i.test(t) && /(marketplace|virginia tech|graduation|grads|book|photographer)/i.test(t)
  if (!describesGradSnap) reasons.push('missing:what_gradsnap_is')

  const hasComparison =
    /\bwithout\b/i.test(t) &&
    /(with gradsnap|on top|in addition|another channel|one more|extra (?:listing|channel)|alongside)/i.test(t)
  if (!hasComparison) reasons.push('missing:with_vs_without')

  const hasAsk =
    /\?/.test(t) ||
    /(could i|would you|open to|mind if|10 minutes|quick (?:call|chat)|take a look|worth a)/i.test(t)
  if (!hasAsk) reasons.push('missing:ask')

  return { ok: reasons.length === 0, reasons }
}
