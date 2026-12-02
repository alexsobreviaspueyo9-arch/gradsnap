'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { audienceCount, sendBroadcast } from '@/app/admin/notifications/actions'

const AUDIENCES = [
  { value: 'photographers', label: 'Photographers' },
  { value: 'clients', label: 'Clients' },
  { value: 'everyone', label: 'Everyone' },
]

export function BroadcastCompose() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [link, setLink] = useState('')
  const [audience, setAudience] = useState('everyone')
  const [confirm, setConfirm] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  async function openConfirm() {
    if (!title.trim() || !body.trim()) {
      toast.error('Add a title and a message first.')
      return
    }
    setBusy(true)
    const n = await audienceCount(audience)
    setBusy(false)
    setConfirm(n)
  }

  async function send() {
    setBusy(true)
    const res = await sendBroadcast({ title, body, link, audience })
    setBusy(false)
    setConfirm(null)
    if ('error' in res) return toast.error(res.error)
    toast.success(`Sent to ${res.count} recipient${res.count === 1 ? '' : 's'}`)
    setTitle('')
    setBody('')
    setLink('')
    router.refresh()
  }

  return (
    <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
      <h2 className="text-xl font-bold tracking-[-0.03em]">Compose a notification</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-title">Title</Label>
            <Input id="b-title" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-body">Message</Label>
            <textarea
              id="b-body"
              maxLength={500}
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="rounded-[var(--radius-control)] border border-border bg-background px-3 py-2 text-sm"
            />
            <span className="self-end text-xs text-muted-foreground">{body.length}/500</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-link">Link (optional)</Label>
            <Input id="b-link" placeholder="/photographers or https://…" value={link} onChange={(e) => setLink(e.target.value)} />
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 text-sm font-medium">Audience</legend>
            <div className="flex flex-wrap gap-4">
              {AUDIENCES.map((a) => (
                <label key={a.value} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="audience"
                    checked={audience === a.value}
                    onChange={() => setAudience(a.value)}
                    className="accent-[var(--dash-orange)]"
                  />
                  {a.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <button
              type="button"
              onClick={openConfirm}
              disabled={busy}
              className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-[var(--dash-orange)] px-5 text-sm font-bold text-[color:var(--dash-ink)] hover:bg-[var(--dash-orange-hover)] disabled:opacity-60"
            >
              Send notification
            </button>
          </div>
        </div>

        {/* Live preview */}
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">Preview</p>
          <div className="rounded-2xl border border-[color:var(--dash-accent)]/10 bg-background p-4">
            <p className="font-semibold">{title || 'Notification title'}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
              {body || 'Your message to recipients appears here.'}
            </p>
            {link.trim() ? (
              <span className="mt-2 inline-block text-sm font-semibold underline underline-offset-4">Open link</span>
            ) : null}
          </div>
        </div>
      </div>

      {confirm !== null ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setConfirm(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold tracking-[-0.02em]">Send to {confirm} recipient{confirm === 1 ? '' : 's'}?</h3>
            <p className="mt-1 text-sm text-muted-foreground">This can&apos;t be undone.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(null)} className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-[color:var(--dash-accent)]/20 px-4 text-sm font-semibold">
                Cancel
              </button>
              <button type="button" onClick={send} disabled={busy} className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-[var(--dash-orange)] px-5 text-sm font-bold text-[color:var(--dash-ink)] disabled:opacity-60">
                {busy ? 'Sending…' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
