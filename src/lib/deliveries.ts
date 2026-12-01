import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { slotDateTime } from '@/lib/date'

type Supabase = SupabaseClient<Database>

export type DeliveryStatus = 'awaiting_photos' | 'submitted' | 'approved' | 'issue_reported'

export type SessionRow = {
  bookingId: string
  deliveryId: string
  status: DeliveryStatus
  clientName: string
  startsAtISO: string
  place: string | null
  fileCount: number
}

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  awaiting_photos: 'Awaiting photos',
  submitted: 'In review',
  approved: 'Completed',
  issue_reported: 'Problem reported',
}

export type SessionTab = 'to_deliver' | 'in_review' | 'completed' | 'all'

export function tabMatches(tab: SessionTab, status: DeliveryStatus): boolean {
  if (tab === 'all') return true
  if (tab === 'to_deliver') return status === 'awaiting_photos' || status === 'issue_reported'
  if (tab === 'in_review') return status === 'submitted'
  return status === 'approved'
}

// Photographer's sessions (deliveries are RLS-scoped to their own bookings).
// Manual joins because the generated types carry no FK relationships.
export async function loadPhotographerSessions(supabase: Supabase): Promise<SessionRow[]> {
  const { data: deliveries } = await supabase
    .from('deliveries')
    .select('id, booking_id, status')
  if (!deliveries || deliveries.length === 0) return []

  const bookingIds = deliveries.map((d) => d.booking_id)
  const deliveryIds = deliveries.map((d) => d.id)
  const [{ data: bookings }, { data: files }] = await Promise.all([
    supabase.from('bookings').select('id, slot_id, client_id, occurrence_start').in('id', bookingIds),
    supabase.from('delivery_files').select('delivery_id').in('delivery_id', deliveryIds),
  ])

  const slotIds = [...new Set((bookings ?? []).map((b) => b.slot_id))]
  const clientIds = [...new Set((bookings ?? []).map((b) => b.client_id))]
  const [{ data: slots }, { data: clients }] = await Promise.all([
    supabase.from('availability_slots').select('id, date, start_time, starts_at, place_name').in('id', slotIds),
    supabase.from('profiles').select('id, full_name').in('id', clientIds),
  ])

  const bookingById = new Map((bookings ?? []).map((b) => [b.id, b]))
  const slotById = new Map((slots ?? []).map((s) => [s.id, s]))
  const nameById = new Map((clients ?? []).map((c) => [c.id, c.full_name ?? 'A client']))
  const fileCount = new Map<string, number>()
  for (const f of files ?? []) fileCount.set(f.delivery_id, (fileCount.get(f.delivery_id) ?? 0) + 1)

  return deliveries
    .map((d) => {
      const b = bookingById.get(d.booking_id)
      const s = b ? slotById.get(b.slot_id) : undefined
      const startsAtISO =
        b?.occurrence_start ?? s?.starts_at ?? (s ? slotDateTime(s.date, s.start_time).toISOString() : '')
      return {
        bookingId: d.booking_id,
        deliveryId: d.id,
        status: d.status,
        clientName: b ? (nameById.get(b.client_id) ?? 'A client') : 'A client',
        startsAtISO,
        place: s?.place_name ?? null,
        fileCount: fileCount.get(d.id) ?? 0,
      }
    })
    .sort((a, b) => b.startsAtISO.localeCompare(a.startsAtISO))
}
