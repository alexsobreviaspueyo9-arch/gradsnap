// Creates due follow-up drafts and closes exhausted leads (section 3). Runs
// from the daily cron with the service-role client. Idempotent: re-running the
// same day creates nothing new. It only writes DRAFTS — a human still sends.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { buildDraft, type DraftChannel } from '@/lib/recruiting/messages'
import { draftConfig } from '@/lib/recruiting/config'
import { followUpDecision } from '@/lib/recruiting/followups'

// A lead has effectively replied once it moved past "contacted".
const REPLIED = new Set(['respondio', 'cuenta_creada', 'perfil_completo'])

type Service = SupabaseClient<Database>

export async function runFollowUps(supabase: Service): Promise<{ drafted: number; closed: number }> {
  // Sent messages, grouped by lead.
  const { data: sentRows } = await supabase
    .from('lead_messages')
    .select('lead_id, follow_up_number, sent_at')
    .eq('status', 'sent')

  const sentByLead = new Map<string, { follow_up_number: number; sent_at: string | null }[]>()
  for (const row of sentRows ?? []) {
    const list = sentByLead.get(row.lead_id) ?? []
    list.push({ follow_up_number: row.follow_up_number, sent_at: row.sent_at })
    sentByLead.set(row.lead_id, list)
  }
  if (sentByLead.size === 0) return { drafted: 0, closed: 0 }

  const { data: leads } = await supabase
    .from('leads')
    .select('id, nombre, estado, closed_at, contact_email, instagram_handle, motivo_encaje')
    .in('id', [...sentByLead.keys()])

  let drafted = 0
  let closed = 0
  for (const l of leads ?? []) {
    const sent = sentByLead.get(l.id) ?? []
    const decision = followUpDecision({
      replied: REPLIED.has(l.estado),
      closed: l.closed_at != null,
      sent,
    })

    if (decision.action === 'close') {
      const { error } = await supabase.from('leads').update({ closed_at: new Date().toISOString() }).eq('id', l.id)
      if (!error) closed += 1
      continue
    }
    if (decision.action !== 'followup') continue

    // Idempotent: skip if a message at this stage already exists.
    const { count } = await supabase
      .from('lead_messages')
      .select('id', { count: 'exact', head: true })
      .eq('lead_id', l.id)
      .eq('follow_up_number', decision.number)
    if (count && count > 0) continue

    const channel: DraftChannel = l.contact_email ? 'email' : 'instagram'
    if (channel === 'instagram' && !l.instagram_handle) continue
    const draft = buildDraft({
      name: l.nombre,
      note: l.motivo_encaje,
      channel,
      variant: 'A',
      followUpNumber: decision.number,
      config: draftConfig(channel),
    })
    const { error } = await supabase.from('lead_messages').insert({
      lead_id: l.id,
      channel,
      variant: 'A',
      body: draft.body,
      status: 'draft',
      follow_up_number: decision.number,
    })
    if (!error) drafted += 1
  }

  return { drafted, closed }
}
