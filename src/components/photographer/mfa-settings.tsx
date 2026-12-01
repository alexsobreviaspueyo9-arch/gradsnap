'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Enrolling = { factorId: string; qr: string; secret: string }

// Authenticator-app (TOTP) two-factor setup. Supabase stores the factors;
// this only drives enroll → verify → unenroll from the browser session.
export function MfaSettings({
  enabled: initialEnabled,
  factorId: initialFactorId,
}: {
  enabled: boolean
  factorId: string | null
}) {
  const supabase = createClient()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [factorId, setFactorId] = useState(initialFactorId)
  const [enrolling, setEnrolling] = useState<Enrolling | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  async function startEnroll() {
    setBusy(true)
    try {
      // Clear any half-finished factor so a retry doesn't collide.
      const { data: list } = await supabase.auth.mfa.listFactors()
      for (const f of list?.all ?? []) {
        if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
      if (error) throw error
      setEnrolling({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
      setCode('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start setup.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmEnroll() {
    if (!enrolling) return
    setBusy(true)
    try {
      const { data: challenge, error: cErr } = await supabase.auth.mfa.challenge({
        factorId: enrolling.factorId,
      })
      if (cErr) throw cErr
      const { error: vErr } = await supabase.auth.mfa.verify({
        factorId: enrolling.factorId,
        challengeId: challenge.id,
        code: code.trim(),
      })
      if (vErr) throw vErr
      setEnabled(true)
      setFactorId(enrolling.factorId)
      setEnrolling(null)
      setCode('')
      toast.success('Two-factor authentication is on')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That code did not work.')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    if (!factorId) return
    if (!window.confirm('Turn off two-factor authentication? You will sign in with just your password.'))
      return
    setBusy(true)
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId })
      if (error) throw error
      setEnabled(false)
      setFactorId(null)
      toast.success('Two-factor authentication is off')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not turn it off.')
    } finally {
      setBusy(false)
    }
  }

  if (enabled) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          Two-factor authentication is <span className="font-bold">on</span>. You&apos;ll enter a code
          from your authenticator app when you sign in.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={disable}
          disabled={busy}
          className="border-[color:var(--dash-accent)] text-[color:var(--dash-accent)]"
        >
          Turn off
        </Button>
      </div>
    )
  }

  if (enrolling) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Scan this with an authenticator app (Google Authenticator, 1Password, Authy), then enter
          the 6-digit code it shows.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element -- data: URL SVG from Supabase */}
        <img
          src={enrolling.qr}
          alt="Two-factor QR code"
          width={180}
          height={180}
          className="rounded-[var(--radius-control)] border border-border bg-white p-2"
        />
        <p className="text-sm text-muted-foreground">
          Can&apos;t scan? Enter this key: <code className="font-mono">{enrolling.secret}</code>
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="mfaCode">Authentication code</Label>
          <Input
            id="mfaCode"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className="max-w-xs"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={confirmEnroll} disabled={busy || code.length < 6}>
            Turn on
          </Button>
          <Button type="button" variant="ghost" onClick={() => setEnrolling(null)} disabled={busy}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Add a second step at sign-in with a code from an authenticator app.
      </p>
      <div>
        <Button type="button" variant="outline" onClick={startEnroll} disabled={busy}>
          Set up two-factor authentication
        </Button>
      </div>
    </div>
  )
}
