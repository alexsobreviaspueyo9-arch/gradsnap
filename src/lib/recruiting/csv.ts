// Manual/CSV import source, section 1. Pure text parsing — no network, nothing
// is fetched. The admin pastes rows exported from a spreadsheet; each becomes a
// RawLead that goes through mergeRawLeads like any other source.

import type { RawLead } from '@/lib/recruiting/sources'

export const CSV_MAX_ROWS = 200

// Header aliases -> our field. The first row must be a header naming at least
// one usable column; everything else is ignored.
const COLUMN_ALIASES: Record<string, keyof RawLead> = {
  name: 'nombre',
  nombre: 'nombre',
  business: 'nombre',
  instagram: 'instagram_handle',
  handle: 'instagram_handle',
  ig: 'instagram_handle',
  website: 'website',
  site: 'website',
  url: 'website',
  email: 'contact_email',
  'contact email': 'contact_email',
  phone: 'phone',
  telephone: 'phone',
  area: 'zona',
  city: 'zona',
  zona: 'zona',
}

// shortcut: splits on commas and strips one layer of surrounding quotes; a
// field with an escaped comma inside quotes is not supported. Upgrade to a real
// CSV parser if imports start carrying quoted commas.
function splitRow(line: string): string[] {
  return line.split(',').map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim())
}

export function parseCsvLeads(text: string): { leads: RawLead[]; invalid: string[] } {
  const rows = String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (rows.length < 2) return { leads: [], invalid: rows }

  const header = splitRow(rows[0]).map((h) => COLUMN_ALIASES[h.toLowerCase()] ?? null)
  if (!header.includes('nombre')) return { leads: [], invalid: rows }

  const leads: RawLead[] = []
  const invalid: string[] = []
  for (const line of rows.slice(1, CSV_MAX_ROWS + 1)) {
    const cells = splitRow(line)
    const lead: RawLead = { nombre: '', source: 'csv' }
    header.forEach((field, i) => {
      if (field && cells[i]) (lead[field] as string) = cells[i]
    })
    if (lead.nombre) leads.push(lead)
    else invalid.push(line)
  }
  return { leads, invalid }
}
