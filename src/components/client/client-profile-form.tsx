'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { updateClientName } from '@/app/client/profile/actions'

export function ClientProfileForm({ fullName, email }: { fullName: string; email: string }) {
  const [name, setName] = useState(fullName)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    const res = await updateClientName(name)
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Profile saved')
  }

  return (
    <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
      <h2 className="text-xl font-bold tracking-[-0.03em]">Your details</h2>
      <div className="mt-4 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="max-w-sm"
            autoComplete="name"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={email} disabled className="max-w-sm" />
          <span className="text-sm text-muted-foreground">Change your email in Settings.</span>
        </div>
        <div>
          <Button type="button" onClick={save} disabled={busy || !name.trim()}>
            Save
          </Button>
        </div>
      </div>
    </section>
  )
}
