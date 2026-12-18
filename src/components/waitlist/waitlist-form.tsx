'use client'

import { useActionState, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { joinWaitlist, type WaitlistState } from '@/app/waitlist/actions'
import type { MarketId } from '@/types/database'
import { trackEvent } from '@/lib/posthog'

type Utm = { source?: string; medium?: string; campaign?: string }

const FIELD =
  'min-h-11 rounded-lg border-transparent text-base placeholder:text-[color:var(--ed-ink-2)] md:text-base'
// Inline so it beats the unlayered `[data-slot='input'] { background: var(--card) }`
// rule in globals.css, which turns fields dark in dark mode.
const FIELD_STYLE = { backgroundColor: 'var(--ed-on-dark)', color: 'var(--ed-ink)' }
const LABEL = 'ed-meta text-[color:var(--ed-on-dark-2)]'

const INITIAL: WaitlistState = { status: 'idle' }

const ROLES = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'photographer', label: 'Photographer' },
  { value: 'other', label: 'Other' },
] as const

export function WaitlistForm({ utm, market }: { utm: Utm; market?: MarketId | null }) {
  const [state, action, pending] = useActionState(joinWaitlist, INITIAL)

  useEffect(() => {
    if (state.event) trackEvent('waitlist_signup', state.event)
  }, [state.event])

  if (state.status === 'joined') {
    return (
      <p role="status" className="text-lg text-[color:var(--ed-on-dark)]">
        You&apos;re on the list. Check your inbox for a confirmation email.
      </p>
    )
  }

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="wl-email" className={LABEL}>Email</Label>
        <Input id="wl-email" name="email" type="email" required maxLength={200} autoComplete="email" className={`h-11 ${FIELD}`} style={FIELD_STYLE} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="wl-grad" className={LABEL}>Graduation date (optional)</Label>
        <Input id="wl-grad" name="graduation_date" type="date" className={`h-11 ${FIELD}`} style={FIELD_STYLE} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="wl-role" className={LABEL}>I am a…</Label>
        <select
          id="wl-role"
          name="role"
          required
          defaultValue=""
          className={`h-11 w-full px-3 ${FIELD}`}
          style={FIELD_STYLE}
        >
          <option value="" disabled>Choose one</option>
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
      </div>

      {/* Market + UTM from the URL, carried through to the signup. */}
      <input type="hidden" name="market" value={market ?? ''} />
      <input type="hidden" name="utm_source" value={utm.source ?? ''} />
      <input type="hidden" name="utm_medium" value={utm.medium ?? ''} />
      <input type="hidden" name="utm_campaign" value={utm.campaign ?? ''} />
      {/* Honeypot: hidden from people and assistive tech. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      {state.status === 'error' ? (
        <p role="alert" className="text-base text-[color:var(--ed-on-dark)]">{state.error}</p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[var(--ed-orange)] px-6 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:bg-[var(--ed-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-on-dark)] disabled:cursor-wait sm:w-auto sm:justify-self-start"
      >
        {pending ? 'Joining…' : 'Join the waitlist'}
      </button>

      <p className="text-sm text-[color:var(--ed-on-dark-2)]">
        We will only email you about GradSnap&apos;s launch. Unsubscribe anytime.
      </p>
    </form>
  )
}
