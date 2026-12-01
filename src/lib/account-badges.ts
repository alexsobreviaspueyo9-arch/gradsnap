import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

type Supabase = SupabaseClient<Database>
export type Unread = { messages: number; notifications: number; sessions: number }

// Sidebar badge counts for the account shell. Conversations are filtered to the
// viewer's own rows by RLS; a conversation is unread when its latest message is
// from the counterpart and newer than the viewer's last-read marker.
export async function loadUnread(
  supabase: Supabase,
  role: 'photographer' | 'client',
  userId: string,
): Promise<Unread> {
  const { count: notifications } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)

  // Sessions badge (photographer only): deliveries awaiting photos or with an
  // issue. RLS already scopes deliveries to the viewer's own bookings.
  let sessions = 0
  if (role === 'photographer') {
    const { count } = await supabase
      .from('deliveries')
      .select('id', { count: 'exact', head: true })
      .in('status', ['awaiting_photos', 'issue_reported'])
    sessions = count ?? 0
  } else {
    // Client: upcoming confirmed sessions (RLS scopes bookings to the client).
    const { count } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', userId)
      .eq('status', 'confirmed')
    sessions = count ?? 0
  }

  const readCol = role === 'photographer' ? 'photographer_last_read_at' : 'client_last_read_at'
  const { data: convs } = await supabase.from('conversations').select(`id, ${readCol}`)

  let messages = 0
  if (convs && convs.length > 0) {
    const ids = convs.map((c) => (c as { id: string }).id)
    const { data: msgs } = await supabase
      .from('booking_messages')
      .select('conversation_id, created_at, sender_id')
      .in('conversation_id', ids)
      .order('created_at', { ascending: false })

    const latest = new Map<string, { created_at: string; sender_id: string }>()
    for (const m of msgs ?? []) {
      if (!latest.has(m.conversation_id)) latest.set(m.conversation_id, m)
    }
    for (const conv of convs) {
      const c = conv as Record<string, string | null> & { id: string }
      const last = latest.get(c.id)
      const lastRead = c[readCol]
      if (last && last.sender_id !== userId && (!lastRead || last.created_at > lastRead)) {
        messages += 1
      }
    }
  }

  return { messages, notifications: notifications ?? 0, sessions }
}
