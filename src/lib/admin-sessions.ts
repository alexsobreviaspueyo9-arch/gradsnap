import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { sessionMoney, sumMoney, type SessionMoney } from '@/lib/admin-money'

type Service = SupabaseClient<Database>

export type AdminSessionRow = SessionMoney & {
  bookingId: string
  startsAtISO: string | null
  photographer: string
  client: string
  status: 'confirmed' | 'cancelled' | 'completed' | 'pending'
  photosSent: boolean
}

export type AdminSessions = {
  rows: AdminSessionRow[]
  summary: { count: number; gross: number; commission: number; photosToSend: number }
}

// Every booked session with its money (from payout_ledger) + delivery state.
// Service-role read (callers must requireAdmin first).
export async function loadAdminSessions(service: Service): Promise<AdminSessions> {
  const { data: ledger } = await service
    .from('payout_ledger')
    .select('booking_id, gross_cents, client_fee_cents, platform_fee_cents, net_cents')
  const rowsLedger = ledger ?? []
  const bookingIds = rowsLedger.map((l) => l.booking_id)
  if (bookingIds.length === 0) {
    return { rows: [], summary: { count: 0, gross: 0, commission: 0, photosToSend: 0 } }
  }

  const [{ data: bookings }, { data: deliveries }] = await Promise.all([
    service.from('bookings').select('id, client_id, slot_id, status, occurrence_start').in('id', bookingIds),
    service.from('deliveries').select('booking_id, status').in('booking_id', bookingIds),
  ])
  const slotIds = [...new Set((bookings ?? []).map((b) => b.slot_id))]
  const { data: slots } = await service
    .from('availability_slots')
    .select('id, photographer_id')
    .in('id', slotIds)
  const photographerIds = [...new Set((slots ?? []).map((s) => s.photographer_id))]
  const clientIds = [...new Set((bookings ?? []).map((b) => b.client_id))]
  const [{ data: photographers }, { data: clients }] = await Promise.all([
    service.from('photographer_profiles').select('id, display_name').in('id', photographerIds),
    service.from('profiles').select('id, full_name').in('id', clientIds),
  ])

  const bookingById = new Map((bookings ?? []).map((b) => [b.id, b]))
  const slotPhotog = new Map((slots ?? []).map((s) => [s.id, s.photographer_id]))
  const photogName = new Map((photographers ?? []).map((p) => [p.id, p.display_name ?? 'Photographer']))
  const clientName = new Map((clients ?? []).map((c) => [c.id, c.full_name ?? 'Client']))
  const deliveryStatus = new Map((deliveries ?? []).map((d) => [d.booking_id, d.status]))

  const rows: AdminSessionRow[] = rowsLedger.map((l) => {
    const b = bookingById.get(l.booking_id)
    const photographerId = b ? slotPhotog.get(b.slot_id) : undefined
    const dStatus = deliveryStatus.get(l.booking_id)
    const photosSent = dStatus === 'submitted' || dStatus === 'approved'
    return {
      ...sessionMoney(l),
      bookingId: l.booking_id,
      startsAtISO: b?.occurrence_start ?? null,
      photographer: photographerId ? (photogName.get(photographerId) ?? 'Photographer') : 'Photographer',
      client: b ? (clientName.get(b.client_id) ?? 'Client') : 'Client',
      status: (b?.status as AdminSessionRow['status']) ?? 'confirmed',
      photosSent,
    }
  })
  rows.sort((a, b) => (b.startsAtISO ?? '').localeCompare(a.startsAtISO ?? ''))

  const totals = sumMoney(rowsLedger)
  return {
    rows,
    summary: {
      count: rows.length,
      gross: totals.gross,
      commission: totals.commission,
      photosToSend: rows.filter((r) => !r.photosSent && r.status !== 'cancelled').length,
    },
  }
}
