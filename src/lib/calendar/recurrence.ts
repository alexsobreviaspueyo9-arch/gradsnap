// Maps the calendar's "Repeat" options to an iCal RRULE string (without DTSTART,
// which is stored separately). Pure and timezone-agnostic: the weekday and
// day-of-month come from the event's wall-clock start (America/New_York).

export type RepeatEnd =
  | { type: 'never' }
  | { type: 'on'; date: string } // YYYY-MM-DD
  | { type: 'after'; count: number }

export type RepeatConfig =
  | { kind: 'none' }
  | { kind: 'daily' }
  | { kind: 'weekly' } // weekly on the start's weekday
  | { kind: 'monthly' } // monthly on the start's day-of-month
  | { kind: 'custom'; unit: 'day' | 'week'; interval: number; end: RepeatEnd }

export type WallClock = { year: number; month: number; day: number }

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

// 0 = Monday … 6 = Sunday, independent of the host timezone.
export function weekdayIndex(w: WallClock): number {
  const d = new Date(Date.UTC(w.year, w.month - 1, w.day))
  return (d.getUTCDay() + 6) % 7
}

function endClause(end: RepeatEnd): string {
  if (end.type === 'after') return `;COUNT=${end.count}`
  if (end.type === 'on') return `;UNTIL=${end.date.replace(/-/g, '')}T235959`
  return ''
}

// Returns the RRULE string (e.g. "FREQ=WEEKLY;BYDAY=SA"), or null for "no repeat".
export function buildRRule(config: RepeatConfig, start: WallClock): string | null {
  switch (config.kind) {
    case 'none':
      return null
    case 'daily':
      return 'FREQ=DAILY'
    case 'weekly':
      return `FREQ=WEEKLY;BYDAY=${BYDAY[weekdayIndex(start)]}`
    case 'monthly':
      return `FREQ=MONTHLY;BYMONTHDAY=${start.day}`
    case 'custom': {
      const interval = Math.max(1, Math.floor(config.interval))
      if (config.unit === 'week') {
        return `FREQ=WEEKLY;INTERVAL=${interval};BYDAY=${BYDAY[weekdayIndex(start)]}${endClause(config.end)}`
      }
      return `FREQ=DAILY;INTERVAL=${interval}${endClause(config.end)}`
    }
  }
}

// Reverse of buildRRule for editing an existing recurring slot. Covers the
// shapes this app produces (FREQ + optional INTERVAL/COUNT/UNTIL).
export function parseRRule(rrule: string | null): RepeatConfig {
  if (!rrule) return { kind: 'none' }
  const parts: Record<string, string> = {}
  for (const pair of rrule.split(';')) {
    const [k, v] = pair.split('=')
    if (k && v) parts[k] = v
  }
  const freq = parts.FREQ
  const interval = parts.INTERVAL ? parseInt(parts.INTERVAL, 10) : 1
  const end: RepeatEnd = parts.COUNT
    ? { type: 'after', count: parseInt(parts.COUNT, 10) }
    : parts.UNTIL
      ? { type: 'on', date: parts.UNTIL.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3') }
      : { type: 'never' }

  if (interval > 1 || parts.COUNT || parts.UNTIL) {
    return { kind: 'custom', unit: freq === 'WEEKLY' ? 'week' : 'day', interval, end }
  }
  if (freq === 'DAILY') return { kind: 'daily' }
  if (freq === 'WEEKLY') return { kind: 'weekly' }
  if (freq === 'MONTHLY') return { kind: 'monthly' }
  return { kind: 'none' }
}

// Human label for the Repeat select, e.g. "Weekly on Saturday".
const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export function weeklyLabel(start: WallClock): string {
  return `Weekly on ${WEEKDAY_NAMES[weekdayIndex(start)]}`
}
export function monthlyLabel(start: WallClock): string {
  return `Monthly on day ${start.day}`
}
