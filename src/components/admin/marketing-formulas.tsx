'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { createFormula, updateFormula, setFormulaActive } from '@/app/admin/marketing/actions'
import { MARKETING_AUDIENCES } from '@/types/database'
import type { MarketingFormula } from '@/lib/marketing/types'

type Draft = {
  name: string
  hook_type: string
  beats: string
  duration_s: string
  text_style: string
  cta: string
  audiences: string[]
  source_note: string
}

function toDraft(f?: MarketingFormula): Draft {
  return {
    name: f?.name ?? '',
    hook_type: f?.hook_type ?? '',
    beats: (f?.beats ?? []).join('\n'),
    duration_s: f?.duration_s != null ? String(f.duration_s) : '',
    text_style: f?.text_style ?? '',
    cta: f?.cta ?? '',
    audiences: f?.audiences ?? [],
    source_note: f?.source_note ?? '',
  }
}

function toInput(d: Draft) {
  return {
    name: d.name.trim(),
    hook_type: d.hook_type.trim(),
    beats: d.beats.split('\n').map((b) => b.trim()).filter(Boolean),
    duration_s: d.duration_s ? Number(d.duration_s) : null,
    text_style: d.text_style.trim() || null,
    cta: d.cta.trim() || null,
    audiences: d.audiences,
    source_note: d.source_note.trim() || null,
  }
}

export function MarketingFormulas({ formulas }: { formulas: MarketingFormula[] }) {
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  return (
    <section className="mt-10 rounded-[var(--radius-card)] border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between px-5 py-3 text-left"
      >
        <span className="font-bold tracking-[-0.03em]">Formulas ({formulas.length})</span>
        <span className="text-muted-foreground">{open ? 'Hide' : 'Show'}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-border p-5">
          {formulas.map((f) => (
            <div key={f.id} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
              {editingId === f.id ? (
                <FormulaForm initial={toDraft(f)} onCancel={() => setEditingId(null)} onSaved={() => setEditingId(null)} formulaId={f.id} />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-semibold">{f.name}</span>{' '}
                    <span className="text-muted-foreground">{f.hook_type} · {f.audiences.join(', ') || 'any'}{f.active ? '' : ' · inactive'}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" onClick={() => setEditingId(f.id)} className="h-11 px-4">Edit</Button>
                    <ActivateButton id={f.id} active={f.active} />
                  </div>
                </div>
              )}
            </div>
          ))}

          {adding ? (
            <div className="border-t border-border pt-3">
              <FormulaForm initial={toDraft()} onCancel={() => setAdding(false)} onSaved={() => setAdding(false)} />
            </div>
          ) : (
            <Button type="button" onClick={() => setAdding(true)} className="h-11 px-4">Add formula</Button>
          )}
        </div>
      )}
    </section>
  )
}

function ActivateButton({ id, active }: { id: string; active: boolean }) {
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={isPending}
      onClick={() => startTransition(async () => { await setFormulaActive(id, !active) })}
      className="h-11 px-4"
    >
      {active ? 'Deactivate' : 'Activate'}
    </Button>
  )
}

function FormulaForm({
  initial,
  formulaId,
  onCancel,
  onSaved,
}: {
  initial: Draft
  formulaId?: string
  onCancel: () => void
  onSaved: () => void
}) {
  const [draft, setDraft] = useState<Draft>(initial)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function toggleAudience(a: string) {
    setDraft((d) => ({
      ...d,
      audiences: d.audiences.includes(a) ? d.audiences.filter((x) => x !== a) : [...d.audiences, a],
    }))
  }

  function handleSave() {
    setError(null)
    startTransition(async () => {
      const input = toInput(draft)
      const res = formulaId ? await updateFormula(formulaId, input) : await createFormula(input)
      if (res.ok) onSaved()
      else setError(res.error ?? 'Could not save.')
    })
  }

  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="f-name">Name</Label>
        <Input id="f-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="f-hook">Hook type</Label>
        <Input id="f-hook" value={draft.hook_type} onChange={(e) => setDraft({ ...draft, hook_type: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="f-beats">Beats (one per line)</Label>
        <Textarea id="f-beats" value={draft.beats} onChange={(e) => setDraft({ ...draft, beats: e.target.value })} rows={3} />
      </div>
      <div className="flex gap-3">
        <div className="flex-1">
          <Label htmlFor="f-dur">Duration (s)</Label>
          <Input id="f-dur" inputMode="numeric" value={draft.duration_s} onChange={(e) => setDraft({ ...draft, duration_s: e.target.value })} />
        </div>
        <div className="flex-1">
          <Label htmlFor="f-style">Text style</Label>
          <Input id="f-style" value={draft.text_style} onChange={(e) => setDraft({ ...draft, text_style: e.target.value })} />
        </div>
      </div>
      <div>
        <Label htmlFor="f-cta">CTA</Label>
        <Input id="f-cta" value={draft.cta} onChange={(e) => setDraft({ ...draft, cta: e.target.value })} />
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Audiences</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {MARKETING_AUDIENCES.map((a) => (
            <label key={a} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.audiences.includes(a)} onChange={() => toggleAudience(a)} />
              {a}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="f-source">Source note</Label>
        <Textarea id="f-source" value={draft.source_note} onChange={(e) => setDraft({ ...draft, source_note: e.target.value })} rows={2} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={handleSave} disabled={isPending} className="h-11 px-4">Save</Button>
        <Button type="button" variant="secondary" onClick={onCancel} className="h-11 px-4">Cancel</Button>
      </div>
    </div>
  )
}
