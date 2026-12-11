'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, ExternalLink, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { dismissNewTasks, syncPlanNow, toggleTaskDone } from '@/app/admin/plan-actions'

export type PlanTaskView = {
  key: string
  title: string
  steps: string[]
  due: string | null
  done: boolean
  isNew: boolean
  rolledFromWeek?: number | null
  isOverdue?: boolean
}

const DONE = '#167A42'

export function TaskRow({ task }: { task: PlanTaskView }) {
  const [done, setDone] = useState(task.done)
  const [, startTransition] = useTransition()

  function toggle() {
    const next = !done
    setDone(next) // optimistic
    startTransition(async () => {
      const res = await toggleTaskDone(task.key, next)
      if (res.error) {
        setDone(!next)
        toast.error(res.error)
      }
    })
  }

  const label = (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
      <span className={done ? 'text-[#5C4A4F] line-through decoration-[#167A42]' : ''}>{task.title}</span>
      {task.due && (
        <span
          className={`rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
            task.isOverdue && !done ? 'border-[#A61B1B] text-[#A61B1B]' : 'border-[#E3DAD0] bg-white'
          }`}
        >
          {task.due}
          {task.isOverdue && !done ? ' · overdue' : ''}
        </span>
      )}
      {task.rolledFromWeek != null && !done && (
        <span className="rounded-full bg-[#F4ECE2] px-2 py-0.5 text-[11px] font-semibold text-[#5C4A4F] whitespace-nowrap">
          Rolled over from Week {task.rolledFromWeek}
        </span>
      )}
      {task.isNew && (
        <span className="rounded-full bg-[#FCE9E2] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#7A2A12] whitespace-nowrap">
          NEW FROM DOC
        </span>
      )}
    </span>
  )

  return (
    <li className="flex items-start gap-1 border-t border-[#E3DAD0] first:border-t-0">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={done}
        aria-label={`${done ? 'Mark not done' : 'Mark done'}: ${task.title}`}
        className="grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167A42]"
      >
        <span
          className="grid size-6 place-items-center rounded-full border-2 transition-colors"
          style={{ borderColor: DONE, backgroundColor: done ? DONE : 'transparent' }}
        >
          {done && <Check className="size-4 text-white" strokeWidth={3} aria-hidden />}
        </span>
      </button>
      {task.steps.length === 0 ? (
        <div className="flex min-h-11 flex-1 items-center py-2.5 text-[15px] font-medium">{label}</div>
      ) : (
        <details className="group min-w-0 flex-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2.5 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
            {label}
            <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ol className="mb-3 list-decimal space-y-1.5 pr-2 pl-5 text-sm leading-relaxed">
            {task.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </details>
      )}
    </li>
  )
}

type SyncBarProps = { lastSynced: string; error: string | null; docUrl: string | null; stale: boolean }

export function SyncBar({ lastSynced, error, docUrl, stale }: SyncBarProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [syncError, setSyncError] = useState<string | null>(null)
  const started = useRef(false)

  function sync() {
    startTransition(async () => {
      const res = await syncPlanNow()
      setSyncError(res.error)
      router.refresh()
    })
  }

  // Lazy sync: the page renders with what's stored, then refreshes in place.
  useEffect(() => {
    if (stale && !started.current) {
      started.current = true
      sync()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stale])

  const shownError = syncError ?? error
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#E3DAD0] bg-white px-3 py-1 text-sm">
      <span aria-live="polite">{pending ? 'Syncing with the doc…' : `Synced ${lastSynced}`}</span>
      {shownError && (
        <span role="alert" className="font-medium text-[#A61B1B]">
          Sync failed: {shownError}
        </span>
      )}
      <span className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={sync}
          disabled={pending}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-semibold hover:bg-[#FBF8F3] disabled:cursor-wait"
        >
          <RefreshCw className={`size-4 ${pending ? 'animate-spin' : ''}`} aria-hidden />
          Sync now
        </button>
        {docUrl && (
          <a
            href={docUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-semibold underline-offset-4 hover:underline"
          >
            Open the doc <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </span>
    </div>
  )
}

export function NewBanner({ count }: { count: number }) {
  const [hidden, setHidden] = useState(false)
  const [pending, startTransition] = useTransition()
  if (hidden || count === 0) return null

  function dismiss() {
    setHidden(true)
    startTransition(async () => {
      const res = await dismissNewTasks()
      if (res.error) {
        setHidden(false)
        toast.error(res.error)
      }
    })
  }

  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-[#FCE9E2] px-4 py-1 text-[#7A2A12]">
      <span className="text-[11px] font-semibold tracking-wide">NEW FROM DOC</span>
      <span className="flex-1 text-sm font-medium">
        {count} new {count === 1 ? 'task was' : 'tasks were'} added to the doc since you last looked.
      </span>
      <button type="button" onClick={dismiss} disabled={pending} className="min-h-11 rounded-lg px-3 text-sm font-semibold underline-offset-4 hover:underline">
        Dismiss
      </button>
    </div>
  )
}
