// Pure helpers for the admin Home page (dates are YYYY-MM-DD strings).

export const SYNC_STALE_MS = 5 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export function nyToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)
}

type WeekRange = { week: number; start_date: string; end_date: string }

// The week containing today; otherwise the one nearest to it.
export function pickCurrentWeek(weeks: WeekRange[], today: string): number | null {
  const inside = weeks.find((w) => w.start_date <= today && today <= w.end_date)
  if (inside) return inside.week
  let best: { week: number; dist: number } | null = null
  for (const w of weeks) {
    const dist = Math.min(Math.abs(daysBetween(today, w.start_date)), Math.abs(daysBetween(today, w.end_date)))
    if (!best || dist < best.dist) best = { week: w.week, dist }
  }
  return best?.week ?? null
}

type SeenTask = { first_seen_at: string; person: string }

// With no plan_seen row yet, the first sync counts as seen (min first_seen_at),
// so the first ever import shows nothing as new.
export function lastSeenFor(tasks: SeenTask[], seenAt: string | null): string | null {
  if (seenAt) return seenAt
  return tasks.reduce<string | null>((min, t) => (!min || t.first_seen_at < min ? t.first_seen_at : min), null)
}

export function isNewTask(task: SeenTask, lastSeen: string | null): boolean {
  return task.person !== 'shared' && lastSeen !== null && Date.parse(task.first_seen_at) > Date.parse(lastSeen)
}

export function countNew(tasks: SeenTask[], seenAt: string | null): number {
  const lastSeen = lastSeenFor(tasks, seenAt)
  return tasks.filter((t) => isNewTask(t, lastSeen)).length
}

export function isSyncStale(lastSyncedAt: string | null, now = Date.now()): boolean {
  return !lastSyncedAt || now - Date.parse(lastSyncedAt) > SYNC_STALE_MS
}
