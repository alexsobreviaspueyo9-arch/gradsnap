'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { resolveTask } from '@/app/admin/leads/actions'
import type { RecruitingTaskKind } from '@/types/database'

export type TaskRow = {
  id: string
  kind: RecruitingTaskKind
  detail: string
  subject: string | null
}

const KIND_LABEL: Record<RecruitingTaskKind, string> = {
  stuck: 'Stuck',
  zero_bookings: 'No bookings',
}

function Task({ task, onDone }: { task: TaskRow; onDone: (id: string) => void }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-border py-3 first:border-t-0">
      <Badge variant="secondary">{KIND_LABEL[task.kind]}</Badge>
      <span className="min-w-0 flex-1 text-sm">
        {task.subject && <span className="font-medium">{task.subject}: </span>}
        {task.detail}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 px-3"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const result = await resolveTask(task.id)
            if (result.error) setError(result.error)
            else onDone(task.id)
          })
        }
      >
        Resolve
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </li>
  )
}

export function TasksPanel({ tasks }: { tasks: TaskRow[] }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const visible = tasks.filter((t) => !hidden.has(t.id))
  if (visible.length === 0) return null

  return (
    <section aria-labelledby="tasks-heading" className="mb-8 rounded-2xl border border-border bg-card p-5">
      <h2 id="tasks-heading" className="text-lg font-medium">
        Tasks <span className="text-muted-foreground tabular-nums">({visible.length})</span>
      </h2>
      <ul className="mt-2">
        {visible.map((t) => (
          <Task key={t.id} task={t} onDone={(id) => setHidden((prev) => new Set(prev).add(id))} />
        ))}
      </ul>
    </section>
  )
}
