import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { feeBreakdown, type ClientSource } from '@/lib/fees'
import { slotDateTime } from '@/lib/date'

type Supabase = SupabaseClient<Database>

export type LedgerStatus = 'pending' | 'eligible' | 'paid' | 'failed' | 'void'

export type EarningRow = {
  bookingId: string
  clientName: string
  startsAtISO: string
  status: LedgerStatus
  sessionPrice: number
  platformFee: number
  net: number
}

export type EarningsSummary = { available: number; pending: number; paid: number }

export const LEDGER_LABEL: Record<LedgerStatus, string> = {
  pending: 'Pending',
  eligible: 'Available',
  paid: 'Paid',
  failed: 'Failed',
  void: 'Void',
}

// Photographer's payout ledger (RLS-scoped). Amounts are computed from the
// stored gross with the single fee function in lib/fees.ts.
export async function loadEarnings(
  supabase: Supabase,
): Promise<{ rows: EarningRow[]; summary: EarningsSummary }> {
  const { data: ledger } = await supabase
    .from('payout_ledger')
    .select('booking_id, gross_cents, status')
  if (!ledger || ledger.length === 0) {
    return { rows: [], summary: { available: 0, pending: 0, paid: 0 } }
  }

  const bookingIds = ledger.map((l) => l.booking_id)
  const { data: bookings } = await supabase
    .from('bookings')
    .select('id, slot_id, client_id, source, occurrence_start')
    .in('id', bookingIds)

  const slotIds = [...new Set((bookings ?? []).map((b) => b.slot_id))]
  const clientIds = [...new Set((bookings ?? []).map((b) => b.client_id))]
  const [{ data: slots }, { data: clients }] = await Promise.all([
    supabase.from('availability_slots').select('id, date, start_time, starts_at').in('id', slotIds),
    supabase.from('profiles').select('id, full_name').in('id', clientIds),
  ])

  const bookingById = new Map((bookings ?? []).map((b) => [b.id, b]))
  const slotById = new Map((slots ?? []).map((s) => [s.id, s]))
  const nameById = new Map((clients ?? []).map((c) => [c.id, c.full_name ?? 'A client']))

  const rows: EarningRow[] = ledger.map((l) => {
    const b = bookingById.get(l.booking_id)
    const s = b ? slotById.get(b.slot_id) : undefined
    const source: ClientSource = b?.source === 'photographer_link' ? 'own' : 'gradsnap'
    const sessionPrice = l.gross_cents / 100
    const breakdown = feeBreakdown(sessionPrice, source)
    const startsAtISO =
      b?.occurrence_start ?? s?.starts_at ?? (s ? slotDateTime(s.date, s.start_time).toISOString() : '')
    return {
      bookingId: l.booking_id,
      clientName: b ? (nameById.get(b.client_id) ?? 'A client') : 'A client',
      startsAtISO,
      status: l.status,
      sessionPrice,
      platformFee: breakdown.commission,
      net: breakdown.photographerPayout,
    }
  })

  const summary = rows.reduce<EarningsSummary>(
    (acc, r) => {
      if (r.status === 'eligible') acc.available += r.net
      else if (r.status === 'pending') acc.pending += r.net
      else if (r.status === 'paid') acc.paid += r.net
      return acc
    },
    { available: 0, pending: 0, paid: 0 },
  )

  rows.sort((a, b) => b.startsAtISO.localeCompare(a.startsAtISO))
  return { rows, summary }
}
