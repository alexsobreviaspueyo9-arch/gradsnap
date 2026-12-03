// Draft outreach messages. Pure: builds the text a human reviews and sends by
// hand — nothing is sent from here. This is the deterministic draft used by
// default and as the always-valid fallback when a model is configured but its
// output fails validateDraft (see message-actions.ts).
//
// The message is centered on a with-vs-without comparison grounded in FACTS:
// without GradSnap a photographer reaches grads only through their own
// marketing; with it they get one more listing on top, nothing replaced. Two
// variants (A/B) differ only by opener so an A/B test measures the opener.
// The offer is fixed: 15% only on GradSnap bookings, bookings open Feb 22.

export type DraftChannel = 'email' | 'instagram'
export type DraftVariant = 'A' | 'B'

// From env at the call site: email/footer identity + the sign-up link.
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

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// The one personalized phrase; falls back to a neutral line when we have no
// specific note for this photographer.
function hook(note: string | null | undefined): string {
  const n = note?.trim()
  return n ? n.replace(/\s+/g, ' ') : 'your graduation and portrait work caught our eye'
}

const WHAT = 'GradSnap, a marketplace where Virginia Tech grads book local photographers for campus graduation sessions'

// Variant A opens with what GradSnap is, B opens with the compliment.
function opener(variant: DraftVariant, note: string | null | undefined): string {
  return variant === 'A'
    ? `We're building ${WHAT}, and ${hook(note)}.`
    : `${capitalize(hook(note))} — which is why I'm reaching out about ${WHAT}.`
}

// The with-vs-without core, identical across variants.
const COMPARISON =
  'Without a listing there, you reach graduating students only through your own marketing. ' +
  'With GradSnap you get one more listing aimed at VT grads on top of everything you already do, ' +
  'with booking, chat and scheduling handled in the platform — nothing replaced, and you keep all your own clients and channels.'

const OFFER = `We take 15% only on bookings that come through GradSnap (nothing on your own clients), and bookings open ${BOOKINGS_OPEN}.`
const ASK = 'Could I grab 10 minutes this week to show you how it works?'

// Persuasion techniques each variant leans on, stored on the draft so the
// learning step can correlate them with outcomes.
export function draftTechniqueTags(variant: DraftVariant): string[] {
  return variant === 'A' ? ['clarity', 'honest_framing'] : ['liking', 'honest_framing']
}

// Follow-ups stay short and reference the first message without repeating it.
function followUpBody(name: string): string {
  return `Hi ${firstName(name)}, just floating this back up — we'd love to have you on GradSnap before bookings open ${BOOKINGS_OPEN}. ${ASK}`
}

function emailFooter(config: DraftConfig): string {
  return `\n\n— ${config.senderName}\n${config.senderAddress}\nNot interested? Reply "stop" and we won't contact you again.`
}

// Append the sign-up link and the channel's required footer/opt-out to a message
// core. Shared by the template and the model path so both carry the CAN-SPAM
// address (email) or the opt-out line (DM).
export function wrapDraftBody(core: string, channel: DraftChannel, config: DraftConfig): string {
  return channel === 'email'
    ? `${core}\n\n${config.signupLink}${emailFooter(config)}`
    : `${core}\n\n${config.signupLink}\n\nReply "stop" to opt out.`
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
  const core = `${greeting}\n\n${opener(variant, note)}\n\n${COMPARISON}\n\n${OFFER}\n\n${ASK}`
  const subject = isEmail
    ? variant === 'A'
      ? 'Graduation bookings on GradSnap'
      : `${firstName(name)}, join GradSnap for grad season`
    : null
  return { subject, body: wrapDraftBody(core, channel, config) }
}
