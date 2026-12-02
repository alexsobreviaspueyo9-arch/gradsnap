// Discovery sources, section 1. A "source" is one way a lead was found
// (keyless web search in scripts/find-leads.mjs, or a manual CSV paste). Pure:
// no network, no DB. Both the CSV import (server action) and any future source
// feed RawLeads through mergeRawLeads so one photographer becomes one lead with
// every source that found them recorded.

import { normalizeHandle } from '@/lib/leads/parse'
import type { LeadSource } from '@/types/database'

export type { LeadSource }

// What any adapter yields before it is written as a lead. All fields optional
// except the name; dedupe keys are derived, not required.
export type RawLead = {
  nombre: string
  instagram_handle?: string | null
  website?: string | null
  contact_email?: string | null
  phone?: string | null
  zona?: string | null
  source: LeadSource
}

// Digits only; a leading US country code is dropped so "+1 (540) 555-0100",
// "540-555-0100" and "15405550100" collapse to one key. Needs >= 7 digits to
// count as a phone at all (shorter = junk).
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null
  let digits = String(input).replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  return digits.length >= 7 && digits.length <= 15 ? digits : null
}

// Bare registrable host, lowercased, no "www.": "https://www.Foo.com/x" -> "foo.com".
export function websiteHost(input: string | null | undefined): string | null {
  if (!input) return null
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    return host.endsWith('instagram.com') ? null : host || null
  } catch {
    return null
  }
}

function normalizeEmail(input: string | null | undefined): string | null {
  if (!input) return null
  const email = String(input).trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email) ? email : null
}

// The identity keys of a lead: any shared key means the same photographer.
export function leadKeys(lead: RawLead): string[] {
  const keys: string[] = []
  const email = normalizeEmail(lead.contact_email)
  const phone = normalizePhone(lead.phone)
  const host = websiteHost(lead.website)
  const handle = normalizeHandle(lead.instagram_handle)
  if (email) keys.push(`email:${email}`)
  if (phone) keys.push(`phone:${phone}`)
  if (host) keys.push(`host:${host}`)
  if (handle) keys.push(`handle:${handle}`)
  return keys
}

type MergedLead = {
  nombre: string
  instagram_handle: string | null
  website: string | null
  contact_email: string | null
  phone: string | null
  zona: string | null
  sources: LeadSource[]
}

function toMerged(lead: RawLead): MergedLead {
  return {
    nombre: lead.nombre.trim(),
    instagram_handle: normalizeHandle(lead.instagram_handle),
    website: websiteHost(lead.website) ? lead.website!.trim() : null,
    contact_email: normalizeEmail(lead.contact_email),
    phone: normalizePhone(lead.phone),
    zona: lead.zona?.trim() || null,
    sources: [lead.source],
  }
}

// Fill a blank field on `into` from `from`, and union the source lists. First
// non-null value wins for each field (adapters are passed most-trusted first).
function absorb(into: MergedLead, from: MergedLead): void {
  into.instagram_handle ??= from.instagram_handle
  into.website ??= from.website
  into.contact_email ??= from.contact_email
  into.phone ??= from.phone
  into.zona ??= from.zona
  for (const s of from.sources) if (!into.sources.includes(s)) into.sources.push(s)
}

// Collapse RawLeads that share any identity key into one lead keeping every
// source. Leads with no identity key at all (name only) are kept as-is, one
// each — we can't safely merge them. `existingKeys` are keys already in the DB;
// a RawLead touching one is dropped (its caller merges server-side instead).
export function mergeRawLeads(
  raw: readonly RawLead[],
  existingKeys: Iterable<string> = []
): MergedLead[] {
  const have = new Set(existingKeys)
  const byKey = new Map<string, MergedLead>()
  const out: MergedLead[] = []

  for (const rawLead of raw) {
    if (!rawLead.nombre?.trim()) continue
    const merged = toMerged(rawLead)
    const keys = leadKeys(rawLead)

    if (keys.some((k) => have.has(k))) continue // already in the DB

    const hit = keys.map((k) => byKey.get(k)).find(Boolean)
    if (hit) {
      absorb(hit, merged)
    } else {
      out.push(merged)
    }
    for (const k of keys) byKey.set(k, hit ?? merged)
  }
  return out
}
