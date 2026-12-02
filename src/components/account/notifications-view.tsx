'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatMessageTime } from '@/lib/chat'
import type { Database } from '@/types/database'
import { cn } from '@/lib/utils'

type Notif = Database['public']['Tables']['notifications']['Row']

// Generic renderer: it only reads title/body/link, so admin-sent notifications
// render with no code changes. Newest first; unread carry a dot; clicking marks
// read and follows the link. Realtime keeps the list live.
export function NotificationsView({ userId, initial }: { userId: string; initial: Notif[] }) {
  const supabase = createClient()
  const router = useRouter()
  const [items, setItems] = useState<Notif[]>(initial)

  useEffect(() => {
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => setItems((prev) => [payload.new as Notif, ...prev]),
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [supabase, userId])

  const hasUnread = items.some((n) => !n.read_at)

  async function open(n: Notif) {
    if (!n.read_at) {
      const now = new Date().toISOString()
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: now } : x)))
      await supabase.from('notifications').update({ read_at: now }).eq('id', n.id)
    }
    if (n.link) router.push(n.link)
  }

  async function markAll() {
    const now = new Date().toISOString()
    setItems((prev) => prev.map((x) => (x.read_at ? x : { ...x, read_at: now })))
    await supabase.from('notifications').update({ read_at: now }).is('read_at', null).eq('user_id', userId)
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-[-0.03em]">Notifications</h1>
        {hasUnread ? (
          <button
            type="button"
            onClick={markAll}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          >
            Mark all as read
          </button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card py-16 text-center">
          <Bell className="size-6 text-muted-foreground" aria-hidden />
          <p className="text-muted-foreground">You&apos;re all caught up.</p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((n) => {
            const unread = !n.read_at
            return (
              <li key={n.id} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={cn(
                    'flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
                    unread ? 'border-l-[3px] border-l-primary' : 'bg-muted/50',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn('mt-1.5 size-2 shrink-0 rounded-full', unread ? 'bg-primary' : 'bg-transparent')}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className={cn('truncate', unread ? 'font-bold' : 'font-semibold')}>{n.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatMessageTime(n.created_at)}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>
                  </span>
                  {unread ? <span className="sr-only">Unread</span> : null}
                </button>
                {n.action_label && n.action_url ? (
                  <div className="px-4 pb-4">
                    <Link
                      href={n.action_url}
                      className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-[var(--dash-orange)] px-5 text-sm font-bold text-[color:var(--dash-ink)] hover:bg-[var(--dash-orange-hover)]"
                    >
                      {n.action_label}
                    </Link>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
