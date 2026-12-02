// Calendar colors assigned stably per photographer id (same id → same color,
// regardless of who else is on the grid). Orange carries maroon-950 text; the
// rest carry white. Cycles when there are more photographers than colors.
export const CAL_COLORS: { bg: string; text: string }[] = [
  { bg: '#E5751F', text: '#1A060D' },
  { bg: '#861F41', text: '#FFFFFF' },
  { bg: '#2F7F79', text: '#FFFFFF' },
  { bg: '#4A6FA5', text: '#FFFFFF' },
  { bg: '#7A4B8C', text: '#FFFFFF' },
]

export function colorForPhotographer(id: string): { bg: string; text: string } {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return CAL_COLORS[h % CAL_COLORS.length]
}

export type CalendarSlotRow = {
  slot_id: string
  photographer_id: string
  photographer_name: string | null
  specialty: string | null
  bio: string | null
  avatar_url: string | null
  instagram_url: string | null
  tiktok_url: string | null
  slot_date: string
  start_time: string
  end_time: string
  place_name: string | null
  base_price: number | null
  hourly_price: number | null
  hourly_rate_cents: number | null
  status: string
  rrule: string | null
  starts_at: string | null
  ends_at: string | null
  exdates: string[] | null
}

export type PhotographerLegend = {
  id: string
  name: string
  color: { bg: string; text: string }
}

// Distinct photographers present, each with its stable color, sorted by name.
export function legendFromSlots(slots: CalendarSlotRow[]): PhotographerLegend[] {
  const byId = new Map<string, PhotographerLegend>()
  for (const s of slots) {
    if (!byId.has(s.photographer_id)) {
      byId.set(s.photographer_id, {
        id: s.photographer_id,
        name: s.photographer_name ?? 'Photographer',
        color: colorForPhotographer(s.photographer_id),
      })
    }
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
}
