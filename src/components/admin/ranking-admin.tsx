'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import type { RankWeights } from '@/lib/ranking/score'
import { saveWeights, revertWeights, setPhotographerOverride } from '@/app/admin/ranking/actions'

export type PhotographerRow = { id: string; name: string; boost: number; pin: boolean; hidden: boolean }

const WEIGHT_FIELDS: { key: keyof RankWeights; label: string }[] = [
  { key: 'fairness', label: 'Fairness (less recent exposure)' },
  { key: 'rating', label: 'Rating' },
  { key: 'responseRate', label: 'Response rate' },
  { key: 'reliability', label: 'Reliability (fewer cancellations)' },
]

function WeightsEditor({ weights }: { weights: RankWeights }) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(WEIGHT_FIELDS.map((f) => [f.key, String(weights[f.key])]))
  )
  const [isPending, startTransition] = useTransition()
  const [note, setNote] = useState<string | null>(null)

  function run(fn: () => Promise<{ error: string | null }>, ok: string) {
    setNote(null)
    startTransition(async () => {
      const r = await fn()
      setNote(r.error ?? ok)
    })
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-card p-4">
      <h2 className="mb-3 text-lg font-bold tracking-[-0.03em]">Weights</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {WEIGHT_FIELDS.map((f) => (
          <label key={f.key} className="text-sm">
            <span className="mb-1 block font-medium">{f.label}</span>
            <input
              type="number"
              step="0.1"
              min={0}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              className="h-11 w-full rounded-[var(--radius-control)] border border-input bg-card px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" disabled={isPending} onClick={() => run(() => saveWeights(values), 'Saved new version')}>
          Save
        </Button>
        <Button type="button" variant="outline" disabled={isPending} onClick={() => run(() => revertWeights(), 'Reverted')}>
          Revert
        </Button>
        {note && <span className="text-sm text-muted-foreground">{note}</span>}
      </div>
    </section>
  )
}

function PhotographerRowEditor({ row }: { row: PhotographerRow }) {
  const [boost, setBoost] = useState(String(row.boost))
  const [pin, setPin] = useState(row.pin)
  const [hidden, setHidden] = useState(row.hidden)
  const [isPending, startTransition] = useTransition()
  const [note, setNote] = useState<string | null>(null)

  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-border py-3">
      <span className="min-w-32 flex-1 font-medium">{row.name}</span>
      <label className="flex items-center gap-1 text-sm">
        Boost
        <input
          type="number"
          step="0.1"
          value={boost}
          onChange={(e) => setBoost(e.target.value)}
          className="h-11 w-20 rounded-[var(--radius-control)] border border-input bg-card px-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
      <label className="flex items-center gap-1 text-sm">
        <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} /> Pin
      </label>
      <label className="flex items-center gap-1 text-sm">
        <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Hide
      </label>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-11"
        disabled={isPending}
        onClick={() => {
          setNote(null)
          startTransition(async () => {
            const r = await setPhotographerOverride(row.id, { boost: Number(boost), pin, hidden })
            setNote(r.error ?? 'Saved')
          })
        }}
      >
        Save
      </Button>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </li>
  )
}

export function RankingAdmin({ weights, photographers }: { weights: RankWeights; photographers: PhotographerRow[] }) {
  return (
    <div className="space-y-6">
      <WeightsEditor weights={weights} />
      <section className="rounded-[var(--radius-card)] border border-border bg-card p-4">
        <h2 className="mb-1 text-lg font-bold tracking-[-0.03em]">Photographers</h2>
        <p className="mb-2 text-sm text-muted-foreground">Boost lifts score; Pin sorts first; Hide removes from results.</p>
        <ul>
          {photographers.map((row) => (
            <PhotographerRowEditor key={row.id} row={row} />
          ))}
        </ul>
      </section>
    </div>
  )
}
