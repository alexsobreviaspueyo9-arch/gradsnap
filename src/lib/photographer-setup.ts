// Setup progress for a photographer: the steps a client needs completed before
// the photographer can be booked. Pure + data-driven so Home, the setup card
// and tests all read one source. The payout step is always shown but only
// counts toward completion when payments are live (PAYMENTS_ENABLED).

export const MIN_PORTFOLIO_PHOTOS = 3

export type SetupStepKey =
  | 'name'
  | 'photo'
  | 'city'
  | 'style'
  | 'bio'
  | 'availability'
  | 'pricing'
  | 'portfolio'
  | 'payout'

export type SetupInput = {
  displayName: string | null
  avatarUrl: string | null
  city: string | null
  specialty: string | null
  bio: string | null
  openSlotCount: number
  hasWeeklyAvailability: boolean
  basePrice: number | null
  packageCount: number
  hourlyRateCents: number | null
  photoCount: number
  hasPayoutAccount: boolean
}

export type SetupStep = {
  key: SetupStepKey
  label: string
  href: string
  done: boolean
  recommended: boolean
  // Whether this step counts toward the completion percentage.
  counts: boolean
}

export type SetupProgress = {
  steps: SetupStep[]
  doneCount: number
  totalCount: number
  percent: number
  complete: boolean
  firstPending: SetupStep | null
}

const PROFILE = '/photographer/profile'

export function getSetupProgress(input: SetupInput, paymentsEnabled: boolean): SetupProgress {
  const steps: SetupStep[] = [
    { key: 'name', label: 'Add your display name', href: PROFILE, done: !!input.displayName?.trim(), recommended: false, counts: true },
    { key: 'photo', label: 'Add a profile photo', href: PROFILE, done: !!input.avatarUrl, recommended: false, counts: true },
    { key: 'city', label: 'Add your city', href: PROFILE, done: !!input.city?.trim(), recommended: false, counts: true },
    { key: 'style', label: 'Pick your style', href: PROFILE, done: !!input.specialty, recommended: false, counts: true },
    { key: 'bio', label: 'Write a short bio', href: PROFILE, done: !!input.bio?.trim(), recommended: false, counts: true },
    {
      key: 'availability',
      label: 'Open times clients can book',
      href: '/photographer/calendar',
      done: input.openSlotCount > 0 || input.hasWeeklyAvailability,
      recommended: false,
      counts: true,
    },
    {
      key: 'pricing',
      label: 'Set your price per hour',
      href: PROFILE,
      done: input.hourlyRateCents != null,
      recommended: false,
      counts: true,
    },
    {
      key: 'portfolio',
      label: `Add ${MIN_PORTFOLIO_PHOTOS} portfolio photos`,
      href: PROFILE,
      done: input.photoCount >= MIN_PORTFOLIO_PHOTOS,
      recommended: false,
      counts: true,
    },
    {
      key: 'payout',
      label: 'Connect your payout account',
      href: '/photographer/settings',
      done: input.hasPayoutAccount,
      recommended: true,
      // Only required (counts) once payments are live.
      counts: paymentsEnabled,
    },
  ]

  const counted = steps.filter((s) => s.counts)
  const doneCount = counted.filter((s) => s.done).length
  const totalCount = counted.length
  const percent = totalCount === 0 ? 100 : Math.round((doneCount / totalCount) * 100)
  const complete = doneCount === totalCount
  const firstPending = steps.find((s) => s.counts && !s.done) ?? null

  return { steps, doneCount, totalCount, percent, complete, firstPending }
}
