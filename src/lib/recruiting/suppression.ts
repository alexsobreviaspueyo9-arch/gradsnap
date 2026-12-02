// Do-not-contact, section 3. Pure helpers to build the suppression keys for a
// lead and to test whether a lead is suppressed. An unsubscribe blocks the
// person AND their whole email domain, so a second address at the same business
// is covered too.

import { normalizeHandle } from '@/lib/leads/parse'
import { websiteHost } from '@/lib/recruiting/sources'

export type Suppression = { email: string | null; domain: string | null; handle: string | null }
export type LeadContact = {
  contact_email?: string | null
  website?: string | null
  instagram_handle?: string | null
}

function emailDomain(email: string | null | undefined): string | null {
  const at = email?.toLowerCase().split('@')
  return at && at.length === 2 && at[1] ? at[1] : null
}

// What to insert when a lead unsubscribes: its email, that email's domain (or
// the website's host), and its handle. Nulls are dropped by the caller.
export function suppressionFor(lead: LeadContact): Suppression {
  const email = lead.contact_email?.trim().toLowerCase() || null
  return {
    email,
    domain: emailDomain(email) ?? websiteHost(lead.website),
    handle: normalizeHandle(lead.instagram_handle),
  }
}

// True if any of the lead's keys appears in the suppression list.
export function isSuppressed(lead: LeadContact, list: readonly Suppression[]): boolean {
  const keys = suppressionFor(lead)
  const emails = new Set(list.map((s) => s.email).filter(Boolean))
  const domains = new Set(list.map((s) => s.domain).filter(Boolean))
  const handles = new Set(list.map((s) => s.handle).filter(Boolean))
  return (
    (keys.email != null && emails.has(keys.email)) ||
    (keys.domain != null && domains.has(keys.domain)) ||
    (keys.handle != null && handles.has(keys.handle))
  )
}
