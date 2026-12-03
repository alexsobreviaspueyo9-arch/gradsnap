'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EVENTS = ['impression', 'click', 'booking'] as const
type RankingEvent = (typeof EVENTS)[number]
type EventInput = { photographerId: string; event: RankingEvent; position: number }

// Log ranking exposure/interaction. Written with the service role (clients can't
// write the admin-only table); fire-and-forget, never blocks the UI.
export async function recordRankingEvents(events: EventInput[], version: number): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return

  const rows = events
    .filter((e) => UUID_RE.test(e.photographerId) && EVENTS.includes(e.event))
    .slice(0, 100)
    .map((e) => ({
      photographer_id: e.photographerId,
      event: e.event,
      position: Number.isFinite(e.position) ? e.position : null,
      config_version: Number.isFinite(version) ? version : null,
    }))
  if (rows.length === 0) return

  const service = createServiceClient()
  const { error } = await service.from('ranking_events').insert(rows)
  if (error) console.error('Recording ranking events failed:', error.message)
}
