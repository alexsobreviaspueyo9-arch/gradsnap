'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { buildDraft, draftTechniqueTags, type DraftChannel } from '@/lib/recruiting/messages'
import { draftConfig } from '@/lib/recruiting/config'
import { isSuppressed, suppressionFor, type Suppression } from '@/lib/recruiting/suppression'
import { MESSAGE_VARIANTS, type MessageStatus } from '@/types/database'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Result = { error: string | null }

async function suppressionList(
  supabase: ReturnType<typeof createServiceClient>
): Promise<Suppression[]> {
  const { data } = await supabase.from('recruiting_suppressions').select('email, domain, handle')
  return data ?? []
}

// Create fresh A/B drafts for every channel the lead has a contact on. Replaces
// any existing first-touch drafts; never touches approved/sent messages. Blocked
// if the lead is on the do-not-contact list.
export async function generateDrafts(leadId: string): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(leadId)) return { error: 'Invalid lead.' }

  const supabase = createServiceClient()
  const { data: lead } = await supabase
    .from('leads')
    .select('id, nombre, motivo_encaje, contact_email, website, instagram_handle')
    .eq('id', leadId)
    .single()
  if (!lead) return { error: 'Lead not found.' }

  if (isSuppressed(lead, await suppressionList(supabase))) {
    return { error: 'This contact is on the do-not-contact list.' }
  }

  const channels: DraftChannel[] = []
  if (lead.contact_email) channels.push('email')
  if (lead.instagram_handle) channels.push('instagram')
  if (channels.length === 0) return { error: 'This lead has no email or Instagram handle.' }

  // Clear old first-touch drafts only.
  await supabase.from('lead_messages').delete().eq('lead_id', leadId).eq('follow_up_number', 0).eq('status', 'draft')

  const rows = channels.flatMap((channel) =>
    MESSAGE_VARIANTS.map((variant) => ({
      lead_id: leadId,
      channel,
      variant,
      follow_up_number: 0,
      status: 'draft' as const,
      technique_tags: draftTechniqueTags(variant),
      body: buildDraft({ name: lead.nombre, note: lead.motivo_encaje, channel, variant, config: draftConfig(channel) }).body,
    }))
  )
  const { error } = await supabase.from('lead_messages').insert(rows)
  if (error) {
    console.error('Generating drafts failed:', error)
    return { error: "Couldn't generate drafts. Try again." }
  }
  revalidatePath('/admin/leads')
  return { error: null }
}

export async function editMessage(messageId: string, body: string): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(messageId)) return { error: 'Invalid message.' }
  const text = String(body ?? '').trim()
  if (!text) return { error: 'Message cannot be empty.' }

  const supabase = createServiceClient()
  const { error } = await supabase.from('lead_messages').update({ body: text }).eq('id', messageId)
  if (error) return { error: "Couldn't save. Try again." }
  revalidatePath('/admin/leads')
  return { error: null }
}

export async function setMessageStatus(messageId: string, status: Extract<MessageStatus, 'approved' | 'rejected'>): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(messageId)) return { error: 'Invalid message.' }

  const supabase = createServiceClient()
  const { error } = await supabase.from('lead_messages').update({ status }).eq('id', messageId)
  if (error) return { error: "Couldn't update. Try again." }
  revalidatePath('/admin/leads')
  return { error: null }
}

// Marks a message sent by hand. Enforces the daily send cap and moves the lead
// to "contacted".
export async function markMessageSent(messageId: string): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(messageId)) return { error: 'Invalid message.' }

  const supabase = createServiceClient()
  const { data: setting } = await supabase.from('recruiting_settings').select('daily_send_cap').eq('id', true).single()
  const cap = setting?.daily_send_cap ?? 10

  const since = new Date()
  since.setUTCHours(0, 0, 0, 0)
  const { count } = await supabase
    .from('lead_messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sent')
    .gte('sent_at', since.toISOString())
  if ((count ?? 0) >= cap) return { error: `Daily send cap reached (${cap}). Raise it in settings or send tomorrow.` }

  const { data: msg, error } = await supabase
    .from('lead_messages')
    .update({ status: 'sent', sent_at: new Date().toISOString() })
    .eq('id', messageId)
    .select('lead_id')
    .single()
  if (error || !msg) return { error: "Couldn't mark it sent. Try again." }

  // Advance the lead to "contacted" if it's still earlier than that.
  await supabase
    .from('leads')
    .update({ estado: 'contactado', contacted_at: new Date().toISOString() })
    .eq('id', msg.lead_id)
    .eq('estado', 'encontrado')

  revalidatePath('/admin/leads')
  return { error: null }
}

// Unsubscribe / "no": permanent do-not-contact for this person AND their domain,
// plus reject their pending drafts and mark the lead do-not-contact.
export async function suppressLead(leadId: string, reason?: string): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(leadId)) return { error: 'Invalid lead.' }

  const supabase = createServiceClient()
  const { data: lead } = await supabase
    .from('leads')
    .select('id, contact_email, website, instagram_handle')
    .eq('id', leadId)
    .single()
  if (!lead) return { error: 'Lead not found.' }

  const keys = suppressionFor(lead)
  if (keys.email || keys.domain || keys.handle) {
    const { error } = await supabase
      .from('recruiting_suppressions')
      .insert({ ...keys, reason: reason?.trim() || 'unsubscribed' })
    // 23505 = already suppressed; that's fine.
    if (error && error.code !== '23505') {
      console.error('Suppression insert failed:', error)
      return { error: "Couldn't add to do-not-contact. Try again." }
    }
  }

  await supabase.from('leads').update({ estado: 'no_contactar' }).eq('id', leadId)
  await supabase.from('lead_messages').update({ status: 'rejected' }).eq('lead_id', leadId).in('status', ['draft', 'approved'])

  revalidatePath('/admin/leads')
  return { error: null }
}

// Record an objection a lead raised, tagged so the weekly report can rank them.
export async function logObjection(leadId: string, tag: string, note?: string): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(leadId)) return { error: 'Invalid lead.' }
  const cleanTag = String(tag ?? '').trim()
  if (!cleanTag) return { error: 'Pick an objection.' }

  const supabase = createServiceClient()
  const { error } = await supabase.from('objection_log').insert({ lead_id: leadId, tag: cleanTag, note: note?.trim() || null })
  if (error) {
    console.error('Logging objection failed:', error)
    return { error: "Couldn't log the objection. Try again." }
  }
  revalidatePath('/admin/leads')
  return { error: null }
}

export async function updateSendCap(cap: number): Promise<Result> {
  await requireAdmin()
  const value = Math.trunc(Number(cap))
  if (!Number.isFinite(value) || value < 0 || value > 1000) return { error: 'Enter a cap between 0 and 1000.' }

  const supabase = createServiceClient()
  const { error } = await supabase.from('recruiting_settings').update({ daily_send_cap: value }).eq('id', true)
  if (error) return { error: "Couldn't save the cap. Try again." }
  revalidatePath('/admin/leads')
  return { error: null }
}
