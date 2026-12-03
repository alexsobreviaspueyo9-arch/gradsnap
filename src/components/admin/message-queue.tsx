'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { OBJECTION_TEMPLATES } from '@/lib/recruiting/objections'
import {
  editMessage,
  markMessageSent,
  setMessageStatus,
  updateSendCap,
} from '@/app/admin/leads/message-actions'

export type QueueMessage = {
  id: string
  lead_nombre: string
  lead_email: string | null
  channel: 'email' | 'instagram'
  variant: 'A' | 'B'
  body: string
  status: 'draft' | 'approved'
  follow_up_number: number
}

type Props = { messages: QueueMessage[]; sentToday: number; cap: number }

async function copy(text: string, done: () => void) {
  try {
    await navigator.clipboard.writeText(text)
    done()
  } catch {
    /* clipboard blocked; the admin can select the text by hand */
  }
}

function SendCapEditor({ cap }: { cap: number }) {
  const [value, setValue] = useState(String(cap))
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="send-cap" className="text-sm text-muted-foreground">
        Daily send cap
      </label>
      <input
        id="send-cap"
        type="number"
        min={0}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-9 w-20 rounded-lg border border-input bg-card px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 px-3"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const result = await updateSendCap(Number(value))
            setMsg(result.error ?? 'Saved')
          })
        }
      >
        Save
      </Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  )
}

function ObjectionPanel() {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  return (
    <details className="rounded-2xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Objection replies</summary>
      <ul className="mt-3 space-y-3">
        {OBJECTION_TEMPLATES.map((t) => (
          <li key={t.id}>
            <p className="text-sm font-medium">{t.label}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.reply}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-1 h-9 px-3"
              onClick={() => copy(t.reply, () => { setCopiedId(t.id); setTimeout(() => setCopiedId(null), 2000) })}
            >
              {copiedId === t.id ? 'Copied' : 'Copy'}
            </Button>
          </li>
        ))}
      </ul>
    </details>
  )
}

function MessageCard({ message }: { message: QueueMessage }) {
  const [body, setBody] = useState(message.body)
  const [sent, setSent] = useState(message.body)
  const [isPending, startTransition] = useTransition()
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  function act(fn: () => Promise<{ error: string | null }>) {
    setNote(null)
    startTransition(async () => {
      const result = await fn()
      if (result.error) setNote(result.error)
    })
  }

  const mailto =
    message.channel === 'email' && message.lead_email
      ? `mailto:${message.lead_email}?subject=${encodeURIComponent('GradSnap')}&body=${encodeURIComponent(body)}`
      : null

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{message.lead_nombre}</p>
        <Badge variant="secondary">{message.channel}</Badge>
        <Badge variant="secondary">Variant {message.variant}</Badge>
        {message.follow_up_number > 0 && <Badge variant="secondary">Follow-up {message.follow_up_number}</Badge>}
        <Badge variant="secondary">{message.status}</Badge>
      </div>

      <Textarea
        className="mt-3"
        rows={6}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onBlur={() => body !== message.body && act(() => editMessage(message.id, body))}
        aria-label={`Message to ${message.lead_nombre}`}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-9 px-3" onClick={() => copy(body, () => { setCopied(true); setTimeout(() => setCopied(false), 2000) })}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
        {mailto && (
          <a
            href={mailto}
            className="inline-flex h-9 items-center rounded-lg border border-input bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            Open mailto
          </a>
        )}
        {message.status === 'draft' && (
          <Button type="button" size="sm" className="h-9 px-3" disabled={isPending} onClick={() => act(() => setMessageStatus(message.id, 'approved'))}>
            Approve
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" className="h-9 px-3 text-destructive hover:bg-destructive/10" disabled={isPending} onClick={() => act(() => setMessageStatus(message.id, 'rejected'))}>
          Reject
        </Button>
        {note && <span className="text-xs text-destructive">{note}</span>}
      </div>

      {/* Paste the message actually sent; saving records it and marks the lead sent. */}
      <div className="mt-3 border-t border-border pt-3">
        <label htmlFor={`sent-${message.id}`} className="text-sm font-medium">
          Message you sent
        </label>
        <Textarea
          id={`sent-${message.id}`}
          className="mt-1"
          rows={4}
          value={sent}
          onChange={(e) => setSent(e.target.value)}
        />
        <Button
          type="button"
          size="sm"
          className="mt-2 h-9 px-3"
          disabled={isPending}
          onClick={() => act(() => markMessageSent(message.id, sent))}
        >
          Save sent
        </Button>
      </div>
    </li>
  )
}

export function MessageQueue({ messages, sentToday, cap }: Props) {
  return (
    <section aria-labelledby="queue-heading" className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="queue-heading" className="text-lg font-medium">
          Approval queue <span className="text-muted-foreground tabular-nums">({messages.length})</span>
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-sm text-muted-foreground tabular-nums">
            Sent today: {sentToday}/{cap}
          </span>
          <SendCapEditor cap={cap} />
        </div>
      </div>

      <ObjectionPanel />

      {messages.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          No drafts waiting. Use &ldquo;Generate drafts&rdquo; on a lead to create A/B messages.
        </p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <MessageCard key={m.id} message={m} />
          ))}
        </ul>
      )}
    </section>
  )
}
