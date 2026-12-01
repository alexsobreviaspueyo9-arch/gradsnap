import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loadConversations, loadThread } from '@/lib/chat'
import { markConversationRead } from '@/lib/actions/chat'
import { MessagesView } from '@/components/chat/messages-view'

export const metadata: Metadata = { title: 'Messages — GradSnap' }

export default async function ClientMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ conversation?: string }>
}) {
  const { conversation } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const conversations = await loadConversations(supabase, 'client', user.id)
  const selected = conversations.find((c) => c.id === conversation) ?? null
  const initialMessages = selected ? await loadThread(supabase, selected.id) : []
  if (selected) await markConversationRead(selected.id)

  return (
    <div>
      <h1 className="mb-6 text-4xl font-bold tracking-[-0.05em]">Messages</h1>
      <MessagesView
        basePath="/client/messages"
        currentUserId={user.id}
        conversations={conversations}
        selected={selected}
        initialMessages={initialMessages}
        emptyText="No chats yet. Reserve a session to start talking with your photographer."
      />
    </div>
  )
}
