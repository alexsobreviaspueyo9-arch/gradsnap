// Draft outreach messages, section 3. Pure: builds the text a human reviews and
// sends by hand — nothing is sent from here. Two variants (A/B) per channel,
// personalized from the fit note. Email carries the required footer (sender
// name, physical address, unsubscribe line); the Instagram DM carries a short
// opt-out line instead.
//
// The offer copy is fixed: 15% commission only on GradSnap bookings, bookings
// open Feb 22, and the ask is a 10-minute call.

export type DraftChannel = 'email' | 'instagram'
export type DraftVariant = 'A' | 'B'

// From env at the call site: EMAIL/footer identity + the sign-up link.
export type DraftConfig = {
  senderName: string
  senderAddress: string
  signupLink: string
}

export type Draft = { subject: string | null; body: string }

const BOOKINGS_OPEN = 'February 22'

function firstName(name: string): string {
  const cleaned = name.replace(/^@/, '').trim()
  return cleaned.split(/\s+/)[0] || 'there'
}

// The one personalized sentence; falls back to a neutral line when we have no
// specific note for this photographer.
function hook(note: string | null | undefined): string {
  const n = note?.trim()
  return n ? n.replace(/\s+/g, ' ') : 'your graduation and portrait work caught our eye'
}

// Variant A leads with the offer, B leads with the compliment — so an A/B test
// measures opener, not wording noise.
function opener(variant: DraftVariant, note: string | null | undefined): string {
  return variant === 'A'
    ? `We're building GradSnap, where Virginia Tech grads book local graduation photographers, and ${hook(note)}.`
    : `${capitalize(hook(note))} — which is exactly why I'm reaching out about GradSnap, where Virginia Tech grads book local graduation photographers.`
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const OFFER = `We only take 15% on bookings that come through GradSnap (nothing on your own clients), and bookings open ${BOOKINGS_OPEN}.`
const ASK = 'Could I grab 10 minutes this week to show you how it works?'

// Follow-ups stay short and reference the first message without repeating it.
function followUpBody(name: string): string {
  return `Hi ${firstName(name)}, just floating this back up — we'd love to have you on GradSnap before bookings open ${BOOKINGS_OPEN}. ${ASK}`
}

function emailFooter(config: DraftConfig): string {
  return `\n\n— ${config.senderName}\n${config.senderAddress}\nNot interested? Reply "stop" and we won't contact you again.`
}

export function buildDraft(opts: {
  name: string
  note?: string | null
  channel: DraftChannel
  variant: DraftVariant
  followUpNumber?: number
  config: DraftConfig
}): Draft {
  const { name, note, channel, variant, config } = opts
  const followUpNumber = opts.followUpNumber ?? 0
  const isEmail = channel === 'email'

  if (followUpNumber > 0) {
    const body = followUpBody(name)
    return {
      subject: isEmail ? 'Following up — GradSnap' : null,
      body: isEmail ? `${body}\n\n${config.signupLink}${emailFooter(config)}` : `${body}\n\nStop to opt out.`,
    }
  }

  const greeting = `Hi ${firstName(name)},`
  const core = `${greeting}\n\n${opener(variant, note)} ${OFFER}\n\n${ASK}`

  if (isEmail) {
    return {
      subject: variant === 'A' ? 'Graduation bookings on GradSnap' : `${firstName(name)}, join GradSnap for grad season`,
      body: `${core}\n\n${config.signupLink}${emailFooter(config)}`,
    }
  }
  // Instagram DM: no subject, no physical address, short opt-out line.
  return { subject: null, body: `${core}\n\n${config.signupLink}\n\nReply "stop" to opt out.` }
}
