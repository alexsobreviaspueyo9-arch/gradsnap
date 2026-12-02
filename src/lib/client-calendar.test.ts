import { describe, it, expect } from 'vitest'
import { colorForPhotographer, legendFromSlots, CAL_COLORS, type CalendarSlotRow } from './client-calendar'

const row = (over: Partial<CalendarSlotRow>): CalendarSlotRow => ({
  slot_id: 's',
  photographer_id: 'p',
  photographer_name: 'Ada',
  specialty: null,
  bio: null,
  avatar_url: null,
  instagram_url: null,
  tiktok_url: null,
  slot_date: '2027-05-10',
  start_time: '09:00:00',
  end_time: '10:00:00',
  place_name: null,
  base_price: 200,
  hourly_price: 100,
  hourly_rate_cents: 10000,
  status: 'open',
  rrule: null,
  starts_at: null,
  ends_at: null,
  exdates: null,
  ...over,
})

describe('client-calendar colors', () => {
  it('is stable for the same id and uses a palette color', () => {
    const a = colorForPhotographer('abc-123')
    expect(colorForPhotographer('abc-123')).toEqual(a)
    expect(CAL_COLORS).toContainEqual(a)
  })

  it('orange carries maroon-950 text (never white on orange)', () => {
    const orange = CAL_COLORS.find((c) => c.bg === '#E5751F')!
    expect(orange.text).toBe('#1A060D')
  })

  it('legend lists distinct photographers sorted by name with their color', () => {
    const legend = legendFromSlots([
      row({ photographer_id: 'p2', photographer_name: 'Zoe' }),
      row({ photographer_id: 'p1', photographer_name: 'Ada' }),
      row({ photographer_id: 'p1', photographer_name: 'Ada' }),
    ])
    expect(legend.map((l) => l.name)).toEqual(['Ada', 'Zoe'])
    expect(legend[0].color).toEqual(colorForPhotographer('p1'))
  })
})
