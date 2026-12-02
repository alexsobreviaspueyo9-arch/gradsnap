'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { dedupe, parseLines } from '@/lib/leads/parse'
import { parseCsvLeads } from '@/lib/recruiting/csv'
import { scoreLead } from '@/lib/recruiting/scoring'
import { leadKeys, mergeRawLeads, type RawLead } from '@/lib/recruiting/sources'
import { SITE_URL } from '@/lib/site'
import { normalizeHttpUrl } from '@/lib/url'
import { LEAD_ESTADOS, type LeadEstado, type SignupSrc } from '@/types/database'

const MAX_IMPORT_CHARS = 10_000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Every call re-checks admin: server actions are public endpoints.
export async function setLeadEstado(
  leadId: string,
  estado: LeadEstado
): Promise<{ error: string | null }> {
  await requireAdmin()

  if (!UUID_RE.test(leadId) || !LEAD_ESTADOS.includes(estado)) {
    return { error: 'Invalid lead or status.' }
  }

  const supabase = createServiceClient()
  const patch =
    estado === 'contactado'
      ? { estado, contacted_at: new Date().toISOString() }
      : { estado }
  const { error } = await supabase.from('leads').update(patch).eq('id', leadId)

  if (error) {
    console.error('Lead status update failed:', error)
    return { error: "Couldn't update the lead. Try again." }
  }

  revalidatePath('/admin/leads')
  return { error: null }
}

// Manual skip flag: keep the lead but drop it to the bottom of the list.
export async function setLeadSkip(leadId: string, skip: boolean): Promise<{ error: string | null }> {
  await requireAdmin()
  if (!UUID_RE.test(leadId)) return { error: 'Invalid lead.' }

  const supabase = createServiceClient()
  const { error } = await supabase.from('leads').update({ skip }).eq('id', leadId)
  if (error) {
    console.error('Lead skip update failed:', error)
    return { error: "Couldn't update the lead. Try again." }
  }
  revalidatePath('/admin/leads')
  return { error: null }
}

// Recompute every lead's 0-100 score from its stored signals with the current
// scoring config, so a config bump (new version) re-ranks the whole list.
export async function rescoreLeads(): Promise<{ error: string | null; scored: number }> {
  await requireAdmin()
  const supabase = createServiceClient()
  const { data: leads, error } = await supabase.from('leads').select('id, signals')
  if (error) {
    console.error('Reading leads to score failed:', error)
    return { error: "Couldn't read the leads. Try again.", scored: 0 }
  }

  let scored = 0
  for (const lead of leads ?? []) {
    const { score, reason, version } = scoreLead(lead.signals ?? {})
    const { error: updateError } = await supabase
      .from('leads')
      .update({ score, score_reason: reason, score_version: version })
      .eq('id', lead.id)
    if (updateError) console.error(`Scoring lead ${lead.id} failed:`, updateError)
    else scored += 1
  }

  revalidatePath('/admin/leads')
  return { error: null, scored }
}

// Mark a recruiting task (stuck / zero-bookings) handled so it drops off the list.
export async function resolveTask(taskId: string): Promise<{ error: string | null }> {
  await requireAdmin()
  if (!UUID_RE.test(taskId)) return { error: 'Invalid task.' }

  const supabase = createServiceClient()
  const { error } = await supabase.from('recruiting_tasks').update({ resolved: true }).eq('id', taskId)
  if (error) {
    console.error('Resolving task failed:', error)
    return { error: "Couldn't resolve the task. Try again." }
  }
  revalidatePath('/admin/leads')
  return { error: null }
}

export type ImportResult = {
  error: string | null
  added: string[]
  duplicates: string[]
  invalid: string[]
}

// Pasted Instagram handles/URLs become 'encontrado' leads. Nothing is fetched
// from instagram.com: the text is only parsed.
export async function importLeads(text: string): Promise<ImportResult> {
  await requireAdmin()

  const { handles, invalid } = parseLines(String(text ?? '').slice(0, MAX_IMPORT_CHARS))
  if (handles.length === 0) {
    return { error: 'No valid Instagram handles found.', added: [], duplicates: [], invalid }
  }

  const supabase = createServiceClient()
  // Every existing lead counts, including no_contactar ones.
  const { data: existing, error: readError } = await supabase
    .from('leads')
    .select('instagram_handle')
    .not('instagram_handle', 'is', null)
  if (readError) {
    console.error('Reading leads for import failed:', readError)
    return { error: "Couldn't read existing leads. Try again.", added: [], duplicates: [], invalid }
  }

  const fresh = dedupe(handles, (existing ?? []).map((row) => row.instagram_handle))
  const duplicates = handles.filter((h) => !fresh.includes(h))
  if (fresh.length > 0) {
    const { error } = await supabase.from('leads').insert(
      fresh.map((handle) => ({
        nombre: `@${handle}`,
        instagram_handle: handle,
        fuente: 'importado',
        prioridad: null,
        estado: 'encontrado' as const,
      }))
    )
    if (error) {
      console.error('Lead import failed:', error)
      return { error: "Couldn't import the leads. Try again.", added: [], duplicates, invalid }
    }
  }

  revalidatePath('/admin/leads')
  return { error: null, added: fresh, duplicates, invalid }
}

// Every lead already in the DB, as identity keys, so an import never creates a
// duplicate of one we have. Reads the four key columns for all leads.
async function existingLeadKeys(
  supabase: ReturnType<typeof createServiceClient>
): Promise<Set<string>> {
  const { data } = await supabase
    .from('leads')
    .select('contact_email, phone, website, instagram_handle')
  const keys = new Set<string>()
  for (const row of data ?? []) {
    for (const k of leadKeys({ nombre: '', source: 'manual', ...row })) keys.add(k)
  }
  return keys
}

// Pasted CSV (header row + rows) becomes 'encontrado' leads. Pure text parsing:
// nothing is fetched. Deduped against each other and against existing leads.
export async function importCsvLeads(text: string): Promise<ImportResult> {
  await requireAdmin()

  const { leads, invalid } = parseCsvLeads(String(text ?? '').slice(0, MAX_IMPORT_CHARS))
  if (leads.length === 0) {
    return { error: 'No rows found. The first line must be a header with a Name column.', added: [], duplicates: [], invalid }
  }

  const supabase = createServiceClient()
  const merged = mergeRawLeads(leads, await existingLeadKeys(supabase))
  const duplicates = leads
    .map((l) => l.nombre.trim())
    .filter((name) => !merged.some((m) => m.nombre === name))

  if (merged.length > 0) {
    const { error } = await supabase.from('leads').insert(
      merged.map((m) => ({
        nombre: m.nombre,
        instagram_handle: m.instagram_handle,
        website: m.website,
        contact_email: m.contact_email,
        phone: m.phone,
        zona: m.zona,
        sources: m.sources,
        fuente: 'csv',
        prioridad: null,
        estado: 'encontrado' as const,
      }))
    )
    if (error) {
      console.error('CSV lead import failed:', error)
      return { error: "Couldn't import the leads. Try again.", added: [], duplicates, invalid }
    }
  }

  revalidatePath('/admin/leads')
  return { error: null, added: merged.map((m) => m.nombre), duplicates, invalid }
}

export type Referral = { nombre: string; instagram_handle?: string; contact_email?: string }

// A replied lead names up to 2 people they'd refer; each becomes a new lead
// linked back with referred_by. Deduped against existing leads.
export async function addReferrals(
  leadId: string,
  referrals: Referral[]
): Promise<{ error: string | null; added: number }> {
  await requireAdmin()
  if (!UUID_RE.test(leadId)) return { error: 'Invalid lead.', added: 0 }

  const clean = (referrals ?? [])
    .slice(0, 2)
    .map((r): RawLead => ({
      nombre: String(r?.nombre ?? '').trim(),
      instagram_handle: r?.instagram_handle ?? null,
      contact_email: r?.contact_email ?? null,
      source: 'manual',
    }))
    .filter((r) => r.nombre)
  if (clean.length === 0) return { error: 'Add at least one name.', added: 0 }

  const supabase = createServiceClient()
  const { data: lead } = await supabase.from('leads').select('id').eq('id', leadId).single()
  if (!lead) return { error: 'Lead not found.', added: 0 }

  const merged = mergeRawLeads(clean, await existingLeadKeys(supabase))
  if (merged.length === 0) return { error: 'Those contacts are already leads.', added: 0 }

  const { error } = await supabase.from('leads').insert(
    merged.map((m) => ({
      nombre: m.nombre,
      instagram_handle: m.instagram_handle,
      contact_email: m.contact_email,
      sources: m.sources,
      fuente: 'referido',
      referred_by: leadId,
      prioridad: null,
      estado: 'encontrado' as const,
    }))
  )
  if (error) {
    console.error('Adding referrals failed:', error)
    return { error: "Couldn't add the referrals. Try again.", added: 0 }
  }

  revalidatePath('/admin/leads')
  return { error: null, added: merged.length }
}

const INVITE_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000

// Median hourly rate of live photographers, to seed a draft profile's price.
// Null when no one has set one yet.
async function medianHourlyRateCents(
  supabase: ReturnType<typeof createServiceClient>
): Promise<number | null> {
  const { data } = await supabase
    .from('photographer_profiles')
    .select('hourly_rate_cents')
    .eq('status', 'claimed')
    .not('hourly_rate_cents', 'is', null)
  const rates = (data ?? [])
    .map((r) => r.hourly_rate_cents)
    .filter((n): n is number => typeof n === 'number')
    .sort((a, b) => a - b)
  if (rates.length === 0) return null
  return rates[Math.floor(rates.length / 2)]
}

function inviteChannel(lead: { contact_email: string | null; instagram_handle: string | null }): SignupSrc {
  if (lead.contact_email) return 'email'
  if (lead.instagram_handle) return 'instagram'
  return 'web'
}

// Concierge: a lead that replied gets a draft photographer profile and a
// one-time claim link (14 days). Only name, area, Instagram and website are
// copied: never photos or bio. Nothing is emailed; the admin sends the link.
// Asking again for the same lead issues a fresh link for the same draft.
export async function createDraftProfile(
  leadId: string
): Promise<{ error: string | null; link: string | null }> {
  await requireAdmin()
  if (!UUID_RE.test(leadId)) return { error: 'Invalid lead.', link: null }

  const supabase = createServiceClient()
  const { data: lead } = await supabase
    .from('leads')
    .select('id, nombre, zona, instagram_handle, website, contact_email, estado')
    .eq('id', leadId)
    .single()
  if (!lead || lead.estado !== 'respondio') {
    return { error: 'Only leads in "Replied" can get a draft profile.', link: null }
  }

  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + INVITE_DAYS * DAY_MS).toISOString()
  const website = normalizeHttpUrl(lead.website)

  const { data: existing } = await supabase
    .from('photographer_profiles')
    .select('id, status')
    .eq('lead_id', lead.id)
    .maybeSingle()
  if (existing?.status === 'claimed') {
    return { error: 'This photographer already claimed their profile.', link: null }
  }

  // Suggested hourly price: the median of live photographers' rates, so the new
  // draft starts near the market and the photographer confirms it after signup.
  const suggestedRate = await medianHourlyRateCents(supabase)

  const { error } = existing
    ? await supabase
        .from('photographer_profiles')
        .update({ invite_token: token, invite_expires_at: expiresAt })
        .eq('id', existing.id)
    : await supabase.from('photographer_profiles').insert({
        status: 'draft',
        lead_id: lead.id,
        display_name: lead.nombre.replace(/^@/, '') || null,
        city: lead.zona,
        instagram_url: lead.instagram_handle ? `https://instagram.com/${lead.instagram_handle}` : null,
        social_links: website ? [{ label: 'Website', url: website }] : [],
        hourly_rate_cents: suggestedRate,
        invite_token: token,
        invite_expires_at: expiresAt,
      })
  if (error) {
    console.error('Creating draft profile failed:', error)
    return { error: "Couldn't create the draft profile. Try again.", link: null }
  }

  return { error: null, link: `${SITE_URL}/reclamar/${token}?src=${inviteChannel(lead)}` }
}
