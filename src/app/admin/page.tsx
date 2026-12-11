import Link from 'next/link'
import localFont from 'next/font/local'
import { formatDistanceToNow } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { requireAdmin } from '@/lib/admin'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { daysBetween, effectiveWeek, isNewTask, isSyncStale, lastSeenFor, nyToday, pickCurrentWeek, rolloverCountsByPerson } from '@/lib/plan/view'
import { NewBanner, SyncBar, TaskRow, type PlanTaskView } from '@/components/admin/plan-home'
import type { Database } from '@/types/database'

export const dynamic = 'force-dynamic'

// Self-hosted (latin subset from Google Fonts) so builds never depend on a Google download.
const interTight = localFont({
  src: [
    { path: '../fonts/InterTight-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/InterTight-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/InterTight-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/InterTight-700.woff2', weight: '700', style: 'normal' },
  ],
})

type Task = Database['public']['Tables']['plan_tasks']['Row']
const PEOPLE = [
  { id: 'alex', name: 'Alex' },
  { id: 'anthony', name: 'Anthony' },
] as const

const card = 'rounded-2xl border border-[#E3DAD0] bg-white'
const meta = 'text-xs font-semibold uppercase tracking-[0.08em] text-[#5C4A4F]'

async function loadPlan() {
  await requireAdmin()
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getUser()
  const service = createServiceClient()
  const [weeks, tasks, gates, sync, seen] = await Promise.all([
    service.from('plan_weeks').select('*').order('week'),
    service.from('plan_tasks').select('*').eq('status', 'active').order('position'),
    service.from('plan_gates').select('*').order('n'),
    service.from('plan_sync').select('*').eq('id', 1).maybeSingle(),
    auth.user
      ? service.from('plan_seen').select('last_seen_at').eq('user_id', auth.user.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  const error = weeks.error ?? tasks.error ?? gates.error ?? sync.error ?? seen.error
  return {
    error,
    weeks: weeks.data ?? [],
    tasks: tasks.data ?? [],
    gates: gates.data ?? [],
    sync: sync.data,
    seenAt: seen.data?.last_seen_at ?? null,
  }
}

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { error, weeks: allWeeks, tasks, gates, sync, seenAt } = await loadPlan()
  const docId = process.env.PLAN_DOC_ID
  const docUrl = docId && /^[\w-]+$/.test(docId) ? `https://docs.google.com/document/d/${docId}/edit` : null
  const lastSynced = sync?.last_synced_at ? `${formatDistanceToNow(new Date(sync.last_synced_at))} ago` : 'never'

  // A week dropped from the doc keeps its row but loses its active Monday row.
  const activeKeys = new Set(tasks.map((t) => t.key))
  const weeks = allWeeks.filter((w) => activeKeys.has(`week-${w.week}-monday`))
  const now = new Date()
  const today = nyToday(now)
  const currentWeek = pickCurrentWeek(weeks, today)
  const asked = Number((await searchParams).week)
  const index = Math.max(0, weeks.findIndex((w) => w.week === (weeks.some((x) => x.week === asked) ? asked : currentWeek)))
  const week = weeks[index]
  const prev = weeks[index - 1]
  const next = weeks[index + 1]

  const lastSeen = lastSeenFor(tasks, seenAt)
  const newCount = tasks.filter((t) => isNewTask(t, lastSeen)).length
  const view = (t: Task): PlanTaskView => {
    const rolled = !t.done && effectiveWeek(t, weeks, now) !== t.week
    return {
      key: t.key,
      title: t.title,
      steps: t.steps,
      due: t.due,
      done: t.done,
      isNew: isNewTask(t, lastSeen),
      rolledFromWeek: rolled ? t.week : null,
      isOverdue: rolled,
    }
  }
  // A person's week = its own tasks plus earlier unchecked tasks rolled into it.
  // The shared Monday check-in stays in its own week (never rolls).
  const peopleTasks = tasks.filter((t) => t.person !== 'shared')
  const weekTasks = week ? peopleTasks.filter((t) => effectiveWeek(t, weeks, now) === week.week) : []
  const monday = week ? tasks.find((t) => t.person === 'shared' && t.week === week.week) : undefined
  const rolledCounts = rolloverCountsByPerson(peopleTasks, weeks, now)

  return (
    <div className={`${interTight.className} space-y-4 rounded-3xl bg-[#FBF8F3] p-3 text-[#1B0A0F] sm:p-6`}>
      <NewBanner count={newCount} />
      <SyncBar lastSynced={lastSynced} error={sync?.error ?? null} docUrl={docUrl} stale={!error && isSyncStale(sync?.last_synced_at ?? null)} />

      {(rolledCounts.alex || rolledCounts.anthony) ? (
        <p className={`${card} flex flex-wrap items-center gap-2 px-4 py-2 text-sm`} role="status">
          <span className={meta}>Rolled over</span>
          {PEOPLE.filter((p) => rolledCounts[p.id]).map((p) => `${p.name} ${rolledCounts[p.id]}`).join(' · ')}
        </p>
      ) : null}

      {error && (
        <p role="alert" className={`${card} p-4 text-sm`}>
          Couldn&apos;t load the plan. If this is the first run, apply supabase/migrations/20261227_plan.sql.
        </p>
      )}

      {!week ? (
        !error && <p className={`${card} p-6 text-sm`}>No plan yet. Press “Sync now” to import the doc.</p>
      ) : (
        <>
          <header className={`${card} p-4 sm:p-6`}>
            <div className="flex items-center gap-2">
              <WeekArrow week={prev?.week} label="Previous week" icon="prev" />
              <div className="min-w-0 flex-1 text-center">
                <p className={meta}>{week.week === currentWeek ? 'This week' : week.label}</p>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Week {week.week}
                  <span className="font-medium text-[#5C4A4F]"> · {week.label}</span>
                </h1>
              </div>
              <WeekArrow week={next?.week} label="Next week" icon="next" />
            </div>
            {week.goal && (
              <p className="mt-4 border-t border-[#E3DAD0] pt-4 text-base leading-relaxed sm:text-lg">
                <span className="font-semibold">Goal: </span>
                {week.goal}
              </p>
            )}
            {week.week !== currentWeek && currentWeek !== null && (
              <Link href="/admin" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
                Back to this week
              </Link>
            )}
          </header>

          {gates.length > 0 && (
            <ol aria-label="Gates" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {gates.map((g) => {
                const left = daysBetween(today, g.date)
                return (
                  <li key={g.n} className={`${card} p-3`}>
                    <p className={meta}>
                      Gate {g.n} · {formatGateDate(g.date)} · {left > 0 ? `${left} days left` : left === 0 ? 'today' : 'date passed'}
                    </p>
                    <p className="mt-1 text-sm font-medium leading-snug">{g.text}</p>
                    {g.owner && <p className="mt-1 text-xs text-[#5C4A4F]">{g.owner}</p>}
                  </li>
                )
              })}
            </ol>
          )}

          {monday && (
            <ul className={`${card} px-2`} aria-label="Shared Monday check-in">
              <TaskRow key={monday.key} task={view(monday)} />
            </ul>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {PEOPLE.map((p) => {
              const mine = weekTasks.filter((t) => t.person === p.id)
              const done = mine.filter((t) => t.done).length
              const pct = mine.length ? Math.round((done / mine.length) * 100) : 0
              return (
                <section key={p.id} aria-labelledby={`plan-${p.id}`} className={`${card} p-3 sm:p-4`}>
                  <div className="flex items-baseline justify-between gap-2 px-1">
                    <h2 id={`plan-${p.id}`} className="text-xl font-bold tracking-tight">{p.name}</h2>
                    <span className="text-sm font-semibold tabular-nums">{done}/{mine.length} done</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${p.name} progress`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mx-1 mt-2 mb-2 h-2 overflow-hidden rounded-full bg-[#E3DAD0]"
                  >
                    <div className="h-full rounded-full bg-[#167A42] transition-[width]" style={{ width: `${pct}%` }} />
                  </div>
                  {mine.length === 0 ? (
                    <p className="px-1 py-3 text-sm text-[#5C4A4F]">No tasks this week.</p>
                  ) : (
                    <ul>
                      {mine.map((t) => (
                        <TaskRow key={t.key} task={view(t)} />
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>

          {next && (
            <aside className={`${card} p-4 sm:p-5`}>
              <p className={meta}>Next week · Week {next.week} · {next.label}</p>
              <p className="mt-1 text-base leading-relaxed">{next.goal || 'No goal written yet.'}</p>
            </aside>
          )}
        </>
      )}
    </div>
  )
}

function WeekArrow({ week, label, icon }: { week: number | undefined; label: string; icon: 'prev' | 'next' }) {
  const Icon = icon === 'prev' ? ChevronLeft : ChevronRight
  const cls = 'grid size-11 shrink-0 place-items-center rounded-full border border-[#E3DAD0]'
  if (week === undefined) {
    return (
      <span className={`${cls} text-[#B9ABA3]`} aria-hidden>
        <Icon className="size-5" />
      </span>
    )
  }
  return (
    <Link href={`/admin?week=${week}`} aria-label={`${label} (week ${week})`} className={`${cls} hover:bg-[#FBF8F3]`}>
      <Icon className="size-5" aria-hidden />
    </Link>
  )
}

function formatGateDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}
