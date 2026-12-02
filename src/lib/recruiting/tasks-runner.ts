// Stuck-detector and zero-bookings alert (section 4). Server-only, run daily
// from the cron with the service-role client. Idempotent via the partial unique
// indexes on open tasks. A stuck lead also gets one drafted nudge (a human sends
// it). Nothing is sent from here.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { buildDraft, type DraftChannel } from '@/lib/recruiting/messages'
import { draftConfig } from '@/lib/recruiting/config'
import { leadActivations } from '@/lib/recruiting/activation'

export const STUCK_DAYS = 10
export const ZERO_BOOKING_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000

type Service = SupabaseClient<Database>

export async function runRecruitingTasks(supabase: Service): Promise<{ stuck: number; zeroBookings: number }> {
  const now = Date.now()

  // Live leads that could be stuck (exclude closed / do-not-contact / already
  // an account).
  const { data: leads } = await supabase
    .from('leads')
    .select('id, nombre, estado, created_at, contacted_at, closed_at, contact_email, instagram_handle, motivo_encaje')
    .is('closed_at', null)
    .not('estado', 'in', '("no_contactar","cuenta_creada","perfil_completo")')
  const liveLeads = leads ?? []
  const leadIds = liveLeads.map((l) => l.id)

  const activations = await leadActivations(supabase, leadIds)

  // Leads with a pending draft already — don't pile on another nudge.
  const { data: pending } = leadIds.length
    ? await supabase.from('lead_messages').select('lead_id').in('lead_id', leadIds).in('status', ['draft', 'approved'])
    : { data: [] as { lead_id: string }[] }
  const hasPendingDraft = new Set((pending ?? []).map((m) => m.lead_id))

  let stuck = 0
  for (const lead of liveLeads) {
    if (activations.get(lead.id)?.activation.hasAccount) continue
    const lastActivity = new Date(lead.contacted_at ?? lead.created_at).getTime()
    if (now - lastActivity < STUCK_DAYS * DAY_MS) continue

    const { error } = await supabase.from('recruiting_tasks').insert({
      lead_id: lead.id,
      kind: 'stuck',
      detail: `Stuck at "${lead.estado}" for ${STUCK_DAYS}+ days — nudge or reclassify.`,
    })
    if (error) continue // 23505 = task already open; fine
    stuck += 1

    // One drafted nudge if we can reach them and nothing is pending.
    if (!hasPendingDraft.has(lead.id) && (lead.contact_email || lead.instagram_handle)) {
      const channel: DraftChannel = lead.contact_email ? 'email' : 'instagram'
      const draft = buildDraft({ name: lead.nombre, note: lead.motivo_encaje, channel, variant: 'A', followUpNumber: 1, config: draftConfig(channel) })
      await supabase.from('lead_messages').insert({ lead_id: lead.id, channel, variant: 'A', body: draft.body, status: 'draft', follow_up_number: 0 })
    }
  }

  // Zero-bookings alert: recruited photographers with an account older than 14
  // days and still no booking.
  let zeroBookings = 0
  for (const act of activations.values()) {
    if (!act.accountCreatedAt || act.firstBooking) continue
    if (now - new Date(act.accountCreatedAt).getTime() < ZERO_BOOKING_DAYS * DAY_MS) continue
    const { error } = await supabase.from('recruiting_tasks').insert({
      photographer_profile_id: act.profileId,
      kind: 'zero_bookings',
      detail: `No bookings ${ZERO_BOOKING_DAYS}+ days after signing up — check their profile/calendar.`,
    })
    if (!error) zeroBookings += 1
  }

  return { stuck, zeroBookings }
}
