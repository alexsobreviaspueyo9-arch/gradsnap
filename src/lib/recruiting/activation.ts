// Derives each recruited lead's activation flags from the app's own tables
// (section 4). Server-only (service-role client). Nothing here is stored on the
// lead — it's computed fresh so it can never go stale.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import type { Activation } from '@/lib/recruiting/funnel'

type Service = SupabaseClient<Database>

export type LeadActivation = {
  activation: Activation
  profileId: string
  accountCreatedAt: string | null
  firstBooking: boolean
}

const today = (): string => new Date().toISOString().slice(0, 10)

// Map of lead_id -> activation for the given leads (those with a linked
// photographer_profile). Leads with no account are simply absent from the map.
export async function leadActivations(
  supabase: Service,
  leadIds: string[]
): Promise<Map<string, LeadActivation>> {
  const result = new Map<string, LeadActivation>()
  if (leadIds.length === 0) return result

  const { data: profiles } = await supabase
    .from('photographer_profiles')
    .select('id, user_id, lead_id, setup_complete, payment_method, payment_link')
    .in('lead_id', leadIds)
  if (!profiles || profiles.length === 0) return result

  const profileIds = profiles.map((p) => p.id)
  const userIds = profiles.map((p) => p.user_id).filter((u): u is string => u != null)

  const [{ data: slots }, { data: accounts }] = await Promise.all([
    supabase.from('availability_slots').select('id, photographer_id, is_booked, starts_at, date').in('photographer_id', profileIds),
    userIds.length
      ? supabase.from('profiles').select('id, created_at').in('id', userIds)
      : Promise.resolve({ data: [] as { id: string; created_at: string }[] }),
  ])

  const slotIds = (slots ?? []).map((s) => s.id)
  const { data: bookings } = slotIds.length
    ? await supabase.from('bookings').select('slot_id, status').in('slot_id', slotIds).neq('status', 'cancelled')
    : { data: [] as { slot_id: string; status: string }[] }

  const now = Date.now()
  const todayStr = today()
  const bookedSlotIds = new Set((bookings ?? []).map((b) => b.slot_id))
  const slotPhotog = new Map((slots ?? []).map((s) => [s.id, s.photographer_id]))
  const createdByUser = new Map((accounts ?? []).map((a) => [a.id, a.created_at]))

  // Per profile: open future slot? booked slot?
  const openByProfile = new Set<string>()
  const bookedByProfile = new Set<string>()
  for (const s of slots ?? []) {
    const future = s.starts_at ? new Date(s.starts_at).getTime() > now : s.date >= todayStr
    if (!s.is_booked && future) openByProfile.add(s.photographer_id)
  }
  for (const slotId of bookedSlotIds) {
    const pid = slotPhotog.get(slotId)
    if (pid) bookedByProfile.add(pid)
  }

  for (const p of profiles) {
    if (!p.lead_id) continue
    const firstBooking = bookedByProfile.has(p.id)
    result.set(p.lead_id, {
      profileId: p.id,
      accountCreatedAt: p.user_id ? (createdByUser.get(p.user_id) ?? null) : null,
      firstBooking,
      activation: {
        hasAccount: p.user_id != null,
        profileComplete: p.setup_complete === true,
        stripeReady: p.payment_method === 'stripe' && p.payment_link != null,
        calendarOpen: openByProfile.has(p.id),
        firstBooking,
      },
    })
  }
  return result
}
