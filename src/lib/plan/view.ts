// Pure helpers for the admin Home page (dates are YYYY-MM-DD strings).

import { APP_TIME_ZONE, zonedDateTime } from '@/lib/date'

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

// --- weekly rollover of unchecked tasks --------------------------------------
// An unchecked task rolls into the next week once Sunday 23:59 ET of its week
// has passed, and keeps rolling every Sunday until checked. Pure + read-time:
// the task key (its original week) never changes.

type RollTask = { week: number; done: boolean }

// The YYYY-MM-DD date `days` after `iso`, by calendar (UTC) math so a DST change
// never shifts the date.
function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// The Sunday that falls inside [start, end]; falls back to end_date.
function anchorSunday(start: string, end: string): string {
  for (let d = start; d <= end; d = addDaysISO(d, 1)) {
    if (new Date(`${d}T00:00:00Z`).getUTCDay() === 0) return d
  }
  return end
}

// effective = original + (Sunday-23:59-ET boundaries passed while unchecked),
// clamped to the last plan week. A checked task stays in its original week.
// Each boundary is rebuilt from a calendar date (anchor + 7·k days) so the ET
// offset is recomputed per Sunday (DST-safe).
export function effectiveWeek(task: RollTask, weeks: WeekRange[], now: Date = new Date()): number {
  if (task.done) return task.week
  const w = weeks.find((x) => x.week === task.week)
  if (!w) return task.week
  const maxWeek = weeks.reduce((m, x) => Math.max(m, x.week), task.week)
  const sunday = anchorSunday(w.start_date, w.end_date)
  let passed = 0
  for (let k = 0; k < 520; k++) {
    const boundary = zonedDateTime(addDaysISO(sunday, 7 * k), '23:59', APP_TIME_ZONE)
    // 23:59 ET hasn't "passed" at 23:59 itself (vs 00:01 Monday): require the
    // next minute, i.e. now at or after Monday 00:00 ET.
    if (now.getTime() >= boundary.getTime() + 60_000) passed += 1
    else break
  }
  return Math.min(task.week + passed, maxWeek)
}

type RolloverTask = RollTask & { person: string }

// How many unchecked tasks have rolled out of their original week, per person.
export function rolloverCountsByPerson(
  tasks: RolloverTask[],
  weeks: WeekRange[],
  now: Date = new Date()
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const t of tasks) {
    if (t.done) continue
    if (effectiveWeek(t, weeks, now) !== t.week) counts[t.person] = (counts[t.person] ?? 0) + 1
  }
  return counts
}
