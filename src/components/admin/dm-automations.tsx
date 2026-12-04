'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { saveDmCampaign, setDmCampaignActive, setDmKillSwitch } from '@/app/admin/marketing/dm-actions'
import type { Database } from '@/types/database'

type Campaign = Database['public']['Tables']['dm_campaigns']['Row']
type LogRow = Database['public']['Tables']['dm_log']['Row']

type Props = {
  campaigns: Campaign[]
  log: LogRow[]
  account: { username: string | null; paused: boolean } | null
  killSwitchEnv: boolean
}

const EMPTY = { id: undefined as string | undefined, keyword: '', dm_text: '', public_reply_text: '', daily_cap: 50, active: false }

const LOG_TONE: Record<string, string> = {
  sent: 'bg-accent text-accent-foreground',
  capped: 'bg-muted text-foreground',
  skipped: 'bg-muted text-muted-foreground',
  failed: 'bg-destructive/10 text-destructive',
}

export function DmAutomations({ campaigns, log, account, killSwitchEnv }: Props) {
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY)

  const connected = Boolean(account)
  const paused = killSwitchEnv || Boolean(account?.paused)

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) {
    setMessage(null)
    startTransition(async () => {
      const res = await fn()
      setMessage(res.ok ? okMsg : (res.error ?? 'Something went wrong.'))
    })
  }

  function handleSave() {
    run(
      () =>
        saveDmCampaign({
          id: form.id,
          keyword: form.keyword,
          dm_text: form.dm_text,
          public_reply_text: form.public_reply_text.trim() || null,
          daily_cap: Number(form.daily_cap),
          active: form.active,
        }),
      form.id ? 'Campaign updated.' : 'Campaign created.'
    )
    if (!form.id) setForm(EMPTY)
  }

  return (
    <details className="mt-10 rounded-[var(--radius-card)] border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between px-4 py-3 text-sm font-bold tracking-[-0.03em]">
        <span>DM automations</span>
        <span className="text-xs font-normal text-muted-foreground">
          {connected ? `@${account?.username ?? 'connected'}` : 'Not connected'}
          {paused ? ' · paused' : ''}
        </span>
      </summary>

      <div className="space-y-6 border-t border-border p-4">
        <p className="text-sm text-muted-foreground">
          Automation sends one private reply (plus an optional public reply) to someone who comments a keyword on our own
          post. It never cold-DMs, follows, likes, or replies to anyone else. Humans still publish every post. Add{' '}
          <span className="font-semibold text-foreground">
            &ldquo;Comment WAITLIST and I&rsquo;ll send you the link&rdquo;
          </span>{' '}
          to the caption of the posts you want this on.
        </p>

        {/* Connection + kill switch */}
        <div className="flex flex-wrap items-center gap-3">
          {connected ? (
            <Badge className="bg-accent text-accent-foreground">Instagram connected</Badge>
          ) : (
            <a
              href="/api/instagram/connect"
              className="text-sm font-semibold text-foreground underline underline-offset-4"
            >
              Connect Instagram
            </a>
          )}
          {connected && (
            <Button
              type="button"
              variant="outline"
              disabled={isPending || killSwitchEnv}
              onClick={() => run(() => setDmKillSwitch(!account?.paused), !account?.paused ? 'Automation paused.' : 'Automation resumed.')}
            >
              {paused ? 'Resume automation' : 'Pause all (kill switch)'}
            </Button>
          )}
          {killSwitchEnv && <span className="text-xs text-muted-foreground">Kill switch forced on by DM_KILL_SWITCH.</span>}
        </div>

        {/* Campaign form */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold tracking-[-0.03em]">{form.id ? 'Edit campaign' : 'New campaign'}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="dm-keyword">Keyword</Label>
              <Input
                id="dm-keyword"
                value={form.keyword}
                onChange={(e) => setForm({ ...form, keyword: e.target.value })}
                placeholder="WAITLIST"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dm-cap">Daily cap</Label>
              <Input
                id="dm-cap"
                type="number"
                min={1}
                max={1000}
                value={form.daily_cap}
                onChange={(e) => setForm({ ...form, daily_cap: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="dm-text">DM text</Label>
            <Textarea
              id="dm-text"
              rows={3}
              value={form.dm_text}
              onChange={(e) => setForm({ ...form, dm_text: e.target.value })}
              placeholder="Thanks for commenting! Here's the GradSnap waitlist: {waitlist_url}."
            />
            <p className="text-xs text-muted-foreground">
              Use <code>{'{waitlist_url}'}</code> for the waitlist link. No &ldquo;free&rdquo;, no invented numbers.
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="dm-public">Public reply (optional)</Label>
            <Input
              id="dm-public"
              value={form.public_reply_text}
              onChange={(e) => setForm({ ...form, public_reply_text: e.target.value })}
              placeholder="Just sent you a DM!"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v === true })} />
            Active
          </label>
          <div className="flex gap-2">
            <Button type="button" onClick={handleSave} disabled={isPending}>
              {form.id ? 'Save changes' : 'Create campaign'}
            </Button>
            {form.id && (
              <Button type="button" variant="outline" onClick={() => setForm(EMPTY)} disabled={isPending}>
                Cancel
              </Button>
            )}
          </div>
        </div>

        {message && <p className="text-sm text-foreground">{message}</p>}

        {/* Campaign list */}
        {campaigns.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold tracking-[-0.03em]">Campaigns</h3>
            <ul className="divide-y divide-border border-t border-border">
              {campaigns.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {c.keyword} {c.active ? <Badge className="bg-accent text-accent-foreground">active</Badge> : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{c.dm_text}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setForm({
                          id: c.id,
                          keyword: c.keyword,
                          dm_text: c.dm_text,
                          public_reply_text: c.public_reply_text ?? '',
                          daily_cap: c.daily_cap,
                          active: c.active,
                        })
                      }
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => run(() => setDmCampaignActive(c.id, !c.active), c.active ? 'Deactivated.' : 'Activated.')}
                    >
                      {c.active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Recent log */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold tracking-[-0.03em]">Recent activity</h3>
          {log.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sends yet.</p>
          ) : (
            <ul className="divide-y divide-border border-t border-border text-sm">
              {log.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="truncate font-mono text-xs text-muted-foreground">{row.comment_id}</span>
                  <span className="flex items-center gap-2">
                    {row.error && <span className="max-w-40 truncate text-xs text-destructive">{row.error}</span>}
                    <Badge className={LOG_TONE[row.status] ?? 'bg-muted text-foreground'}>{row.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </details>
  )
}
