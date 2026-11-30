'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { signOut } from '@/lib/actions/auth'
import {
  updateEmail,
  updatePassword,
  updateNotificationPrefs,
  updateListed,
  requestAccountDeletion,
  signOutEverywhere,
} from '@/app/photographer/settings/actions'
import type { NotificationPrefs as Prefs } from '@/lib/notification-prefs'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-6">
      <h2 className="mb-4 text-lg font-bold tracking-[-0.02em]">{title}</h2>
      {children}
    </section>
  )
}

export function SettingsView({
  email,
  provider,
  listed,
  prefs: initialPrefs,
}: {
  email: string
  provider: string
  listed: boolean
  prefs: Prefs
}) {
  const [newEmail, setNewEmail] = useState(email)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>(initialPrefs)
  const [paused, setPaused] = useState(!listed)
  const [busy, setBusy] = useState(false)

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

  async function requestDeletion() {
    if (!window.confirm('Request account deletion? Our team will follow up by email. Nothing is deleted automatically.')) return
    setBusy(true)
    const res = await requestAccountDeletion()
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Request sent. We will be in touch.')
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-[-0.03em]">Settings</h1>

      {paused ? (
        <p className="mt-4 rounded-2xl border border-border bg-muted px-4 py-3 text-sm text-foreground">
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
