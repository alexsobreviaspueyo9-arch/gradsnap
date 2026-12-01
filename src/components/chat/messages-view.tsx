import Link from 'next/link'
import Image from 'next/image'
import { ChevronLeft, MessageCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMessageTime, type Conversation } from '@/lib/chat'
import { ChatThread } from '@/components/chat/chat-thread'
import type { BookingMessage } from '@/types/database'

type Props = {
  basePath: string
  currentUserId: string
  conversations: Conversation[]
  selected: Conversation | null
  initialMessages: BookingMessage[]
  emptyText: string
  /** Photographer's saved replies, insertable into the message box. */
  templates?: { id: string; title: string; body: string }[]
}

function ConversationList({
  basePath,
  currentUserId,
  conversations,
  selectedId,
}: {
  basePath: string
  currentUserId: string
  conversations: Conversation[]
  selectedId: string | null
}) {
  return (
    <ul className="space-y-1 p-2">
      {conversations.map((c) => {
        const isActive = c.id === selectedId
        const preview = c.lastMessage
          ? `${c.lastMessage.sender_id === currentUserId ? 'You: ' : ''}${c.lastMessage.body}`
          : 'No messages yet'
        return (
          <li key={c.id}>
            <Link
              href={`${basePath}?conversation=${c.id}`}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors',
                isActive ? 'bg-accent border-l-[3px] border-l-primary' : 'hover:bg-muted'
              )}
            >
              {c.counterpartAvatarUrl ? (
                <Image
                  src={c.counterpartAvatarUrl}
                  alt=""
                  width={40}
                  height={40}
                  className="size-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted font-bold text-muted-foreground"
                >
                  {c.counterpartName.trim().charAt(0).toUpperCase() || 'G'}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={cn('truncate', c.unread ? 'font-bold' : 'font-medium')}>
                    {c.counterpartName}
                  </span>
                  {c.lastMessage && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatMessageTime(c.lastMessage.created_at)}
                    </span>
                  )}
                </span>
                <span className="mt-1 flex items-center gap-2">
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-sm',
                      c.unread ? 'font-medium text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {preview}
                  </span>
                  {c.unread ? (
                    <span aria-label="Unread" className="size-2.5 shrink-0 rounded-full bg-[var(--dash-orange)]" />
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function MessagesView({
  basePath,
  currentUserId,
  conversations,
  selected,
  initialMessages,
  emptyText,
  templates = [],
}: Props) {
  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-16 text-center gs-elev-1">
        <span className="flex size-12 items-center justify-center rounded-full bg-muted">
          <MessageCircle className="size-5 text-muted-foreground" />
        </span>
        <p className="max-w-sm text-sm text-muted-foreground">{emptyText}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside
        aria-label="Conversations"
        className={cn(
          'rounded-2xl border border-border bg-card lg:max-h-[70dvh] lg:overflow-y-auto',
          selected && 'hidden lg:block'
        )}
      >
        <ConversationList
          basePath={basePath}
          currentUserId={currentUserId}
          conversations={conversations}
          selectedId={selected?.id ?? null}
        />
      </aside>

      {selected ? (
        <section
          aria-label={`Chat with ${selected.counterpartName}`}
          className="flex h-[70dvh] flex-col overflow-hidden rounded-2xl border border-border bg-card"
        >
          <header className="flex items-center gap-2 border-b px-2 py-3 sm:px-4">
            <Link
              href={basePath}
              aria-label="All conversations"
              className="flex size-11 items-center justify-center rounded-full hover:bg-muted lg:hidden"
            >
              <ChevronLeft className="size-5" />
            </Link>
            <div className="min-w-0 px-2">
              <h2 className="truncate font-bold tracking-[-0.02em]">{selected.counterpartName}</h2>
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                {basePath.startsWith('/client') ? 'Photographer' : 'Client'}
              </p>
            </div>
          </header>
          <ChatThread
            key={selected.id}
            conversationId={selected.id}
            currentUserId={currentUserId}
            canWrite={selected.canWrite}
            initialMessages={initialMessages}
            templates={templates}
          />
        </section>
      ) : (
        <div className="hidden items-center justify-center rounded-2xl border border-border bg-card p-10 text-sm text-muted-foreground lg:flex gs-elev-1">
          Choose a conversation.
        </div>
      )}
    </div>
  )
}
