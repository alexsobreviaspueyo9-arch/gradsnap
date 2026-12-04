import { parsePlan, type ParsedPlan, type ParsedTask } from './parse'

// Pure sync logic (no Supabase/Google imports) so it can be unit-tested.

export const MONDAY_TITLE = 'Monday check-in: 30 minutes comparing the week with the targets'

export type ExistingTask = { key: string; status: string }
type TaskRow = ParsedTask & { status: 'active'; updated_at: string }
export type PlanWrites = {
  fresh: (TaskRow & { first_seen_at: string })[] // insert, never overwrite
  kept: TaskRow[] // upsert; leaves first_seen_at and done* untouched
  removed: string[] // keys to hide (status removed)
}

export function mondayTask(week: number): ParsedTask {
  return { key: `week-${week}-monday`, week, person: 'shared', title: MONDAY_TITLE, steps: [], due: 'Monday', position: 0 }
}

// Match by key: same key keeps its done state; keys missing from the parse
// become removed; removed keys that come back become active again.
export function planWrites(parsed: ParsedPlan, existing: ExistingTask[], now: string): PlanWrites {
  const tasks = [...parsed.tasks, ...parsed.weeks.map((w) => mondayTask(w.week))]
  const known = new Set(existing.map((t) => t.key))
  const parsedKeys = new Set(tasks.map((t) => t.key))
  const row = (t: ParsedTask): TaskRow => ({ ...t, status: 'active', updated_at: now })
  return {
    fresh: tasks.filter((t) => !known.has(t.key)).map((t) => ({ ...row(t), first_seen_at: now })),
    kept: tasks.filter((t) => known.has(t.key)).map(row),
    removed: existing.filter((t) => t.status === 'active' && !parsedKeys.has(t.key)).map((t) => t.key),
  }
}

export type PlanIO = {
  startYear(): number
  readState(): Promise<{ docModifiedTime: string | null; tasks: ExistingTask[] }>
  fetchModifiedTime(): Promise<string>
  fetchMarkdown(): Promise<string>
  apply(parsed: ParsedPlan, writes: PlanWrites, now: string): Promise<void>
  markSynced(docModifiedTime: string, now: string): Promise<void>
  recordError(message: string): Promise<void>
}

export type SyncOutcome = { ok: true; changed: boolean } | { ok: false; error: string }

export async function runSync(io: PlanIO, now = new Date()): Promise<SyncOutcome> {
  const nowIso = now.toISOString()
  try {
    const startYear = io.startYear()
    const state = await io.readState()
    const modified = await io.fetchModifiedTime()
    if (state.docModifiedTime === modified) {
      await io.markSynced(modified, nowIso)
      return { ok: true, changed: false }
    }
    // Parse fully BEFORE any write: a bad doc never touches stored data.
    const parsed = parsePlan(await io.fetchMarkdown(), startYear)
    if (parsed.weeks.length === 0) throw new Error('The doc parsed to 0 weeks, so nothing was changed. Check the "### Week N: dates" headings.')
    await io.apply(parsed, planWrites(parsed, state.tasks, nowIso), nowIso)
    await io.markSynced(modified, nowIso)
    return { ok: true, changed: true }
  } catch (e) {
    const error = (e instanceof Error ? e.message : 'Sync failed.').slice(0, 300)
    // The caller still gets the error if even recording it fails (DB down).
    await io.recordError(error).catch(() => undefined)
    return { ok: false, error }
  }
}
