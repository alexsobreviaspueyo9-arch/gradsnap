import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loadConversations, loadThread } from '@/lib/chat'
import { markConversationRead } from '@/lib/actions/chat'
import { MessagesView } from '@/components/chat/messages-view'

export const metadata: Metadata = { title: 'Messages — GradSnap' }

const BASE = '/photographer/messages'

export default async function PhotographerMessagesPage({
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

  const conversations = await loadConversations(supabase, 'photographer', user.id)
  const selected = conversations.find((c) => c.id === conversation) ?? null
  const initialMessages = selected ? await loadThread(supabase, selected.id) : []
  if (selected) await markConversationRead(selected.id)

  const { data: templates } = await supabase
    .from('message_templates')
    .select('id, title, body')
    .eq('user_id', user.id)
    .order('created_at')

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold tracking-[-0.03em]">Messages</h1>
      <MessagesView
        basePath={BASE}
        currentUserId={user.id}
        conversations={conversations}
        selected={selected}
        initialMessages={initialMessages}
        emptyText="When a client books you, your chat with them opens here."
        templates={templates ?? []}
      />
    </div>
  )
}
