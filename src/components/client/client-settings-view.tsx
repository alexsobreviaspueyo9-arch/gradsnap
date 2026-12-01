'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button, buttonVariants } from '@/components/ui/button'
import { signOut } from '@/lib/actions/auth'
import { MfaSettings } from '@/components/photographer/mfa-settings'
import {
  updateEmail,
  updatePassword,
  requestAccountDeletion,
  signOutEverywhere,
} from '@/app/photographer/settings/actions'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
      <h2 className="text-xl font-bold tracking-[-0.03em]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function ClientSettingsView({
  email,
  provider,
  mfaEnabled,
  mfaFactorId,
}: {
  email: string
  provider: string
  mfaEnabled: boolean
  mfaFactorId: string | null
}) {
  const [newEmail, setNewEmail] = useState(email)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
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

  async function requestDeletion() {
    if (!window.confirm('Request account deletion? Our team will follow up by email.')) return
    setBusy(true)
    const res = await requestAccountDeletion()
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Request sent. We will be in touch.')
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-4xl font-bold tracking-[-0.05em]">Settings</h1>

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
            <div className="flex flex-col gap-2 border-t border-[color:var(--dash-accent)]/10 pt-4">
              <p className="text-sm font-medium">Change password</p>
              <Input type="password" placeholder="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} className="max-w-sm" autoComplete="current-password" />
              <Input type="password" placeholder="New password (min 8 characters)" value={next} onChange={(e) => setNext(e.target.value)} className="max-w-sm" autoComplete="new-password" />
              <Input type="password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="max-w-sm" autoComplete="new-password" />
              <div>
                <Button type="button" onClick={savePassword} disabled={busy || !current || !next}>
                  Update password
                </Button>
              </div>
            </div>
          ) : (
            <p className="border-t border-[color:var(--dash-accent)]/10 pt-4 text-sm text-muted-foreground">
              You sign in with {provider}.
            </p>
          )}
        </div>
      </Section>

      <Section title="Security">
        <MfaSettings enabled={mfaEnabled} factorId={mfaFactorId} />
      </Section>

      <Section title="Your data">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Download a ZIP of the information we store for your account.</p>
          <div>
            <a href="/api/account/export" className={cn(buttonVariants({ variant: 'outline' }))} download>
              Download my data
            </a>
          </div>
        </div>
      </Section>

      <Section title="Session">
        <div className="flex flex-wrap gap-2">
          <form action={signOut}>
            <Button type="submit" variant="outline">Sign out</Button>
          </form>
          <form action={signOutEverywhere}>
            <Button type="submit" variant="outline">Sign out of all devices</Button>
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
