'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { CONTACT_PATH, ACCESSIBILITY_PATH } from '@/lib/site'
import { PHOTOGRAPHER_TERMS_PATH } from '@/lib/photographer-terms'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button, buttonVariants } from '@/components/ui/button'
import { signOut } from '@/lib/actions/auth'
import { setAnalyticsOptOut } from '@/lib/posthog'
import { MfaSettings } from '@/components/photographer/mfa-settings'
import {
  updateEmail,
  updatePassword,
  updateNotificationPrefs,
  updateListed,
  updatePrivacySettings,
  updateBookingPreferences,
  requestAccountDeletion,
  signOutEverywhere,
} from '@/app/photographer/settings/actions'
import type { BookingPreferences } from '@/app/photographer/settings/actions'
import type { NotificationPrefs as Prefs } from '@/lib/notification-prefs'

const NOTICE_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'No minimum' },
  { value: 12, label: '12 hours' },
  { value: 24, label: '1 day' },
  { value: 48, label: '2 days' },
  { value: 72, label: '3 days' },
  { value: 168, label: '1 week' },
]
const WINDOW_OPTIONS: { value: number; label: string }[] = [
  { value: 30, label: '1 month' },
  { value: 60, label: '2 months' },
  { value: 90, label: '3 months' },
  { value: 180, label: '6 months' },
]
const BUFFER_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'None' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 60, label: '1 hour' },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
      <h2 className="text-xl font-bold tracking-[-0.03em]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function PrefSelect({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint: string
  value: number
  options: { value: number; label: string }[]
  onChange: (value: number) => void
}) {
  const id = label.replace(/\s+/g, '-').toLowerCase()
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="h-11 rounded-[var(--radius-control)] border border-border bg-background px-3 text-sm"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className="text-sm text-muted-foreground">{hint}</span>
    </div>
  )
}

export function SettingsView({
  email,
  provider,
  listed,
  prefs: initialPrefs,
  searchIndexing: initialSearchIndexing,
  analyticsOptOut: initialAnalyticsOptOut,
  mfaEnabled,
  mfaFactorId,
  bookingPrefs: initialBookingPrefs,
}: {
  email: string
  provider: string
  listed: boolean
  prefs: Prefs
  searchIndexing: boolean
  analyticsOptOut: boolean
  mfaEnabled: boolean
  mfaFactorId: string | null
  bookingPrefs: BookingPreferences
}) {
  const [newEmail, setNewEmail] = useState(email)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>(initialPrefs)
  const [paused, setPaused] = useState(!listed)
  const [searchIndexing, setSearchIndexing] = useState(initialSearchIndexing)
  const [analyticsOptOut, setAnalyticsOptOutState] = useState(initialAnalyticsOptOut)
  const [bookingPrefs, setBookingPrefs] = useState<BookingPreferences>(initialBookingPrefs)
  const [busy, setBusy] = useState(false)

  // Keep this browser's PostHog state in sync with the saved choice (it is the
  // source of truth across devices; PostHog itself only remembers per-browser).
  useEffect(() => {
    setAnalyticsOptOut(initialAnalyticsOptOut)
  }, [initialAnalyticsOptOut])

  async function saveEmail() {
    setBusy(true)
    const res = await updateEmail(newEmail.trim())
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Check your new address to confirm')
  }

  async function savePassword() {
    if (next !== confirm) return toast.error('New passwords do not match.')
    setBusy(true)
    const res = await updatePassword(current, next)
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    setCurrent('')
    setNext('')
    setConfirm('')
    toast.success('Password updated')
  }

  async function savePrefs(update: Partial<Prefs>) {
    const nextPrefs = { ...prefs, ...update }
    setPrefs(nextPrefs)
    const res = await updateNotificationPrefs(nextPrefs)
    if ('error' in res) {
      setPrefs(prefs)
      toast.error(res.error)
    }
  }

  async function savePaused(value: boolean) {
    setPaused(value)
    const res = await updateListed(!value)
    if ('error' in res) {
      setPaused(!value)
      toast.error(res.error)
    } else {
      toast.success(value ? 'Your profile is hidden from search' : 'Your profile is visible again')
    }
  }

  async function saveSearchIndexing(value: boolean) {
    setSearchIndexing(value)
    const res = await updatePrivacySettings({ search_indexing: value })
    if ('error' in res) {
      setSearchIndexing(!value)
      toast.error(res.error)
    } else {
      toast.success(value ? 'Search engines can index your profile' : 'Your profile is hidden from search engines')
    }
  }

  async function saveAnalyticsOptOut(value: boolean) {
    setAnalyticsOptOutState(value)
    setAnalyticsOptOut(value)
    const res = await updatePrivacySettings({ analytics_opt_out: value })
    if ('error' in res) {
      setAnalyticsOptOutState(!value)
      setAnalyticsOptOut(!value)
      toast.error(res.error)
    }
  }

  async function saveBookingPrefs(update: Partial<BookingPreferences>) {
    const nextPrefs = { ...bookingPrefs, ...update }
    const prev = bookingPrefs
    setBookingPrefs(nextPrefs)
    const res = await updateBookingPreferences(nextPrefs)
    if ('error' in res) {
      setBookingPrefs(prev)
      toast.error(res.error)
    } else {
      toast.success('Booking preferences saved')
    }
  }

  async function requestDeletion() {
    if (!window.confirm('Request account deletion? Our team will follow up by email. Nothing is deleted automatically.')) return
    setBusy(true)
    const res = await requestAccountDeletion()
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Request sent. We will be in touch.')
  }

  return (
    <div className="flex flex-col gap-4 [&_input[type=checkbox]]:size-4 [&_input[type=checkbox]]:accent-[var(--dash-orange)]">
      <h1 className="text-4xl font-bold tracking-[-0.05em]">Settings</h1>

      {paused ? (
        <p className="rounded-2xl border border-[color:var(--dash-accent)]/20 bg-card px-4 py-3 text-sm text-foreground">
          New bookings are paused. Your profile is hidden from search.
        </p>
      ) : null}

      <Section title="Account">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="max-w-sm"
              />
              <Button type="button" variant="outline" onClick={saveEmail} disabled={busy || !newEmail.trim()}>
                Change email
              </Button>
            </div>
          </div>

          {provider === 'email' ? (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <p className="text-sm font-medium">Change password</p>
              <Input
                type={showPw ? 'text' : 'password'}
                placeholder="Current password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className="max-w-sm"
                autoComplete="current-password"
              />
              <Input
                type={showPw ? 'text' : 'password'}
                placeholder="New password (min 8 characters)"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                className="max-w-sm"
                autoComplete="new-password"
              />
              <Input
                type={showPw ? 'text' : 'password'}
                placeholder="Confirm new password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="max-w-sm"
                autoComplete="new-password"
              />
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} />
                Show passwords
              </label>
              <div>
                <Button type="button" onClick={savePassword} disabled={busy || !current || !next}>
                  Update password
                </Button>
              </div>
            </div>
          ) : (
            <p className="border-t border-border pt-4 text-sm text-muted-foreground">
              You sign in with {provider}.
            </p>
          )}
        </div>
      </Section>

      <Section title="Security">
        <MfaSettings enabled={mfaEnabled} factorId={mfaFactorId} />
      </Section>

      <Section title="Notifications">
        <div className="flex flex-col gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_new_booking}
              onChange={(e) => savePrefs({ email_new_booking: e.target.checked })}
            />
            Email me when a session is booked
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_new_message}
              onChange={(e) => savePrefs({ email_new_message: e.target.checked })}
            />
            Email me when I get a new message
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_reminders}
              onChange={(e) => savePrefs({ email_reminders: e.target.checked })}
            />
            Email me reminders to deliver photos
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.email_announcements}
              onChange={(e) => savePrefs({ email_announcements: e.target.checked })}
            />
            Email me GradSnap announcements
          </label>
          <p className="text-sm text-muted-foreground">
            In-app notifications are always on. Security alerts, payout and account emails are always
            sent and can&apos;t be turned off.
          </p>
        </div>
      </Section>

      <Section title="Visibility">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={paused} onChange={(e) => savePaused(e.target.checked)} />
          Pause new bookings (hide my profile from search)
        </label>
      </Section>

      <Section title="Booking preferences">
        <div className="grid gap-4 sm:grid-cols-2">
          <PrefSelect
            label="Minimum notice"
            hint="How far ahead a client must book."
            value={bookingPrefs.min_notice_hours}
            options={NOTICE_OPTIONS}
            onChange={(v) => saveBookingPrefs({ min_notice_hours: v })}
          />
          <PrefSelect
            label="Booking window"
            hint="How far into the future clients can book."
            value={bookingPrefs.booking_window_days}
            options={WINDOW_OPTIONS}
            onChange={(v) => saveBookingPrefs({ booking_window_days: v })}
          />
          <PrefSelect
            label="Buffer between sessions"
            hint="Gap kept before and after each session."
            value={bookingPrefs.buffer_minutes}
            options={BUFFER_OPTIONS}
            onChange={(v) => saveBookingPrefs({ buffer_minutes: v })}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="maxPerDay">Sessions per day</Label>
            <select
              id="maxPerDay"
              className="h-11 rounded-[var(--radius-control)] border border-border bg-background px-3 text-sm"
              value={bookingPrefs.max_sessions_per_day ?? ''}
              onChange={(e) =>
                saveBookingPrefs({
                  max_sessions_per_day: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            >
              <option value="">No limit</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span className="text-sm text-muted-foreground">Most sessions you&apos;ll take in one day.</span>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Times use America/New_York. These apply to new bookings only.
        </p>
      </Section>

      <Section title="Privacy">
        <div className="flex flex-col gap-3">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={searchIndexing}
              onChange={(e) => saveSearchIndexing(e.target.checked)}
            />
            <span>
              Let search engines index my public profile
              <span className="block text-muted-foreground">
                Off adds a &ldquo;no index&rdquo; tag and removes you from the sitemap. You still
                appear on GradSnap.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={analyticsOptOut}
              onChange={(e) => saveAnalyticsOptOut(e.target.checked)}
            />
            <span>
              Don&apos;t use my activity for product analytics
              <span className="block text-muted-foreground">
                Stops GradSnap from recording how you use the app on this account.
              </span>
            </span>
          </label>
        </div>
      </Section>

      <Section title="Session">
        <div className="flex flex-wrap gap-2">
          <form action={signOut}>
            <Button type="submit" variant="outline">
              Sign out
            </Button>
          </form>
          <form action={signOutEverywhere}>
            <Button type="submit" variant="outline">
              Sign out of all devices
            </Button>
          </form>
        </div>
      </Section>

      <Section title="Your data">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Download a ZIP of the information we store for your account.
          </p>
          <div>
            <a
              href="/api/account/export"
              className={cn(buttonVariants({ variant: 'outline' }))}
              download
            >
              Download my data
            </a>
          </div>
        </div>
      </Section>

      <Section title="Help &amp; legal">
        <ul className="flex flex-col gap-2 text-sm">
          <li>
            <Link href={CONTACT_PATH} className="font-semibold underline underline-offset-4">
              Contact support
            </Link>
          </li>
          <li>
            <Link href={ACCESSIBILITY_PATH} className="font-semibold underline underline-offset-4">
              Accessibility statement
            </Link>
          </li>
          <li>
            <Link
              href={PHOTOGRAPHER_TERMS_PATH}
              className="font-semibold underline underline-offset-4"
            >
              Photographer terms
            </Link>
          </li>
        </ul>
      </Section>

      <Section title="Danger zone">
        <Button
          type="button"
          variant="outline"
          onClick={requestDeletion}
          disabled={busy}
          className="border-[color:var(--dash-accent)] text-[color:var(--dash-accent)]"
        >
          Request account deletion
        </Button>
      </Section>
    </div>
  )
}
