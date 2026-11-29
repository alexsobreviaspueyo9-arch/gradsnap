'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { LocationPicker } from './location-picker'
import type { SlotPlace } from '@/lib/calendar/slots'
import type { RepeatConfig, RepeatEnd } from '@/lib/calendar/recurrence'
import { weeklyLabel, monthlyLabel } from '@/lib/calendar/recurrence'

export type DraftSlot = {
  id: string | null
  date: string // YYYY-MM-DD
  startTime: string // HH:MM
  endTime: string // HH:MM
  repeat: RepeatConfig
  place: SlotPlace
  recurring: boolean
}

export type SaveScope = 'single' | 'all'

const TIMES = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2)
  return `${String(h).padStart(2, '0')}:${i % 2 ? '30' : '00'}`
})
function fmt12(t: string): string {
  const [h, m] = t.split(':').map(Number)
  const ap = h < 12 ? 'AM' : 'PM'
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`
}

function wall(draft: DraftSlot) {
  const [year, month, day] = draft.date.split('-').map(Number)
  return { year, month, day }
}

export function EventPopover({
  draft: initial,
  title,
  hasKey,
  onSave,
  onDelete,
  onClose,
}: {
  draft: DraftSlot
  title: string
  hasKey: boolean
  onSave: (draft: DraftSlot, scope: SaveScope) => void
  onDelete: (scope: SaveScope) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<DraftSlot>(initial)
  const [scope, setScope] = useState<SaveScope>('single')
  const set = (patch: Partial<DraftSlot>) => setDraft((d) => ({ ...d, ...patch }))
  const w = wall(draft)

  // Repeat as a single select value, with "custom" revealing extra fields.
  const repeatValue = draft.repeat.kind
  function setRepeat(kind: RepeatConfig['kind']) {
    if (kind === 'custom') {
      set({ repeat: { kind: 'custom', unit: 'week', interval: 1, end: { type: 'never' } } })
    } else {
      set({ repeat: { kind } as RepeatConfig })
    }
  }

  const custom = draft.repeat.kind === 'custom' ? draft.repeat : null
  function setCustom(patch: Partial<Extract<RepeatConfig, { kind: 'custom' }>>) {
    if (!custom) return
    set({ repeat: { ...custom, ...patch } })
  }
  function setEnd(end: RepeatEnd) {
    if (!custom) return
    set({ repeat: { ...custom, end } })
  }

  const isExisting = draft.id !== null

  return (
    <div className="w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-popover p-4 text-popover-foreground">
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold tracking-[-0.02em]">{title}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      {isExisting && draft.recurring ? (
        <fieldset className="mt-3 flex gap-4 text-sm">
          <legend className="sr-only">Apply to</legend>
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={scope === 'single'} onChange={() => setScope('single')} />
            This event
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={scope === 'all'} onChange={() => setScope('all')} />
            All events
          </label>
        </fieldset>
      ) : null}

      <div className="mt-3 flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ev-date">Date</Label>
          <Input
            id="ev-date"
            type="date"
            value={draft.date}
            onChange={(e) => set({ date: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-start">Start</Label>
            <select
              id="ev-start"
              value={draft.startTime}
              onChange={(e) => set({ startTime: e.target.value })}
              className="h-11 rounded-[10px] border border-input bg-card px-3 text-sm"
            >
              {TIMES.map((t) => (
                <option key={t} value={t}>
                  {fmt12(t)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-end">End</Label>
            <select
              id="ev-end"
              value={draft.endTime}
              onChange={(e) => set({ endTime: e.target.value })}
              className="h-11 rounded-[10px] border border-input bg-card px-3 text-sm"
            >
              {TIMES.map((t) => (
                <option key={t} value={t}>
                  {fmt12(t)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ev-repeat">Repeat</Label>
          <select
            id="ev-repeat"
            value={repeatValue}
            onChange={(e) => setRepeat(e.target.value as RepeatConfig['kind'])}
            className="h-11 rounded-[10px] border border-input bg-card px-3 text-sm"
          >
            <option value="none">Does not repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">{weeklyLabel(w)}</option>
            <option value="monthly">{monthlyLabel(w)}</option>
            <option value="custom">Custom…</option>
          </select>
        </div>

        {custom ? (
          <div className="flex flex-col gap-3 rounded-[10px] border border-border p-3">
            <div className="flex items-center gap-2 text-sm">
              <span>Every</span>
              <Input
                type="number"
                min={1}
                value={custom.interval}
                onChange={(e) => setCustom({ interval: Math.max(1, Number(e.target.value) || 1) })}
                className="w-16"
                aria-label="Interval"
              />
              <select
                value={custom.unit}
                onChange={(e) => setCustom({ unit: e.target.value as 'day' | 'week' })}
                className="h-11 rounded-[10px] border border-input bg-card px-3 text-sm"
                aria-label="Unit"
              >
                <option value="day">days</option>
                <option value="week">weeks</option>
              </select>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              <span>Ends</span>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={custom.end.type === 'never'}
                  onChange={() => setEnd({ type: 'never' })}
                />
                Never
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={custom.end.type === 'on'}
                  onChange={() => setEnd({ type: 'on', date: draft.date })}
                />
                On
                <Input
                  type="date"
                  disabled={custom.end.type !== 'on'}
                  value={custom.end.type === 'on' ? custom.end.date : ''}
                  onChange={(e) => setEnd({ type: 'on', date: e.target.value })}
                  className="w-40"
                  aria-label="End date"
                />
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={custom.end.type === 'after'}
                  onChange={() => setEnd({ type: 'after', count: 10 })}
                />
                After
                <Input
                  type="number"
                  min={1}
                  disabled={custom.end.type !== 'after'}
                  value={custom.end.type === 'after' ? custom.end.count : 10}
                  onChange={(e) => setEnd({ type: 'after', count: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-16"
                  aria-label="Occurrence count"
                />
                times
              </label>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label>Location</Label>
          <LocationPicker value={draft.place} onChange={(place) => set({ place })} hasKey={hasKey} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        {isExisting ? (
          <Button type="button" variant="ghost" onClick={() => onDelete(scope)}>
            Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onSave(draft, scope)}>
            Save
          </Button>
        </div>
      </div>
    </div>
  )
}
