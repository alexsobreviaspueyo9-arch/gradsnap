// Activation funnel, section 4. Pure: given a lead's outreach state and the
// activation flags DERIVED from the app's own tables (account, profile, stripe,
// calendar, booking — never duplicated into leads), return the furthest stage
// reached. The later stages come from real data, so they can be true even if an
// earlier outreach step was skipped; we report the furthest that holds.

export const FUNNEL_STAGES = [
  'found',
  'drafted',
  'sent',
  'replied',
  'account',
  'profile_complete',
  'stripe_ready',
  'calendar_open',
  'first_booking',
] as const
export type FunnelStage = (typeof FUNNEL_STAGES)[number]

export const FUNNEL_LABELS: Record<FunnelStage, string> = {
  found: 'Found',
  drafted: 'Drafted',
  sent: 'Sent',
  replied: 'Replied',
  account: 'Account',
  profile_complete: 'Profile complete',
  stripe_ready: 'Payments ready',
  calendar_open: 'Calendar open',
  first_booking: 'First booking',
}

// The derived part, from app tables.
export type Activation = {
  hasAccount: boolean
  profileComplete: boolean
  stripeReady: boolean
  calendarOpen: boolean
  firstBooking: boolean
}

export type FunnelInput = {
  estado: string
  hasDraft: boolean
  hasSent: boolean
  activation: Activation | null
}

// Each stage -> is it reached? Reported stage is the furthest true one.
function reached(input: FunnelInput): Record<FunnelStage, boolean> {
  const a = input.activation
  const replied = ['respondio', 'cuenta_creada', 'perfil_completo'].includes(input.estado)
  return {
    found: true,
    drafted: input.hasDraft,
    sent: input.hasSent || input.estado === 'contactado' || replied,
    replied,
    account: a?.hasAccount ?? false,
    profile_complete: a?.profileComplete ?? false,
    stripe_ready: a?.stripeReady ?? false,
    calendar_open: a?.calendarOpen ?? false,
    first_booking: a?.firstBooking ?? false,
  }
}

export function funnelStage(input: FunnelInput): FunnelStage {
  const hit = reached(input)
  for (let i = FUNNEL_STAGES.length - 1; i >= 0; i--) {
    if (hit[FUNNEL_STAGES[i]]) return FUNNEL_STAGES[i]
  }
  return 'found'
}
