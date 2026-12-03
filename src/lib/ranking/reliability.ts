// Photographer reliability. Server-only. Counts late photographer cancellations
// in the current season — fed into rank() (fewer = higher) and used to pause a
// listing at LATE_CANCEL_PAUSE_THRESHOLD.

import 'server-only'
import type { createServiceClient } from '@/lib/supabase/service'
import { LATE_CANCEL_PAUSE_THRESHOLD } from '@/lib/cancellation-policy'

export { LATE_CANCEL_PAUSE_THRESHOLD }

type Service = ReturnType<typeof createServiceClient>
const SEASON_DAYS = 120

// Late photographer cancellations per photographer in the season window.
// Bookings carry only slot_id, so we map slots -> photographers first.
export async function lateCancellationCounts(service: Service, photographerIds: string[]): Promise<Record<string, number>> {
  if (photographerIds.length === 0) return {}
  const since = new Date(Date.now() - SEASON_DAYS * 86_400_000).toISOString()

  const { data: slots } = await service
    .from('availability_slots')
    .select('id, photographer_id')
    .in('photographer_id', photographerIds)
  const slotToPhotographer = new Map((slots ?? []).map((s) => [s.id, s.photographer_id]))
  if (slotToPhotographer.size === 0) return {}

  const { data: cancels } = await service
    .from('bookings')
    .select('slot_id')
    .eq('cancelled_by', 'photographer')
    .eq('cancelled_late', true)
    .gte('cancelled_at', since)
    .in('slot_id', [...slotToPhotographer.keys()])

  const counts: Record<string, number> = {}
  for (const b of cancels ?? []) {
    const pid = slotToPhotographer.get(b.slot_id)
    if (pid) counts[pid] = (counts[pid] ?? 0) + 1
  }
  return counts
}

// One photographer's late-cancellation count this season.
export async function lateCancellationCount(service: Service, photographerId: string): Promise<number> {
  const counts = await lateCancellationCounts(service, [photographerId])
  return counts[photographerId] ?? 0
}
