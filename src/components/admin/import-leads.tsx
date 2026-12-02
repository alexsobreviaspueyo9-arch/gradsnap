'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { importCsvLeads, importLeads, type ImportResult } from '@/app/admin/leads/actions'
import { DEFAULT_IMPORT_MAX } from '@/lib/leads/parse'

type Mode = 'handles' | 'csv'

function summary(result: ImportResult): string {
  const parts = [`${result.added.length} added`]
  if (result.duplicates.length) parts.push(`${result.duplicates.length} already existed (${result.duplicates.join(', ')})`)
  if (result.invalid.length) parts.push(`${result.invalid.length} invalid (${result.invalid.join(', ')})`)
  return parts.join(', ')
}

const MODES: { value: Mode; label: string }[] = [
  { value: 'handles', label: 'Instagram handles' },
  { value: 'csv', label: 'CSV' },
]

export function ImportLeads() {
  const [mode, setMode] = useState<Mode>('handles')
  const [text, setText] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [isPending, startTransition] = useTransition()

  function switchMode(next: Mode) {
    setMode(next)
    setResult(null)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const next = mode === 'csv' ? await importCsvLeads(text) : await importLeads(text)
      setResult(next)
      if (!next.error) setText('')
    })
  }

  return (
    <form onSubmit={handleSubmit} className="mb-8 space-y-3 rounded-2xl border border-border bg-card p-5 sm:p-6 gs-elev-1">
      <Label htmlFor="import-text" className="text-base font-semibold">
        Import
      </Label>

      <div role="tablist" aria-label="Import type" className="inline-flex gap-1 rounded-xl bg-muted p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="tab"
            aria-selected={mode === m.value}
            onClick={() => switchMode(m.value)}
            className={cn(
              'flex h-9 items-center rounded-[10px] px-3 text-sm font-medium transition-colors',
              mode === m.value ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {mode === 'csv' ? (
          <>
            Paste CSV rows with a header line. Columns: <code>Name</code> (required), <code>Instagram</code>,{' '}
            <code>Website</code>, <code>Email</code>, <code>Phone</code>, <code>City</code>. Added as &ldquo;Found&rdquo;;
            duplicates (by email, phone, website or handle) are merged.
          </>
        ) : (
          <>
            Paste Instagram handles or links, one per line (max {DEFAULT_IMPORT_MAX}). They&apos;re added as
            &ldquo;Found&rdquo; with no priority; ones that already exist are skipped.
          </>
        )}
      </p>
      <Textarea
        id="import-text"
        rows={mode === 'csv' ? 6 : 4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          mode === 'csv'
            ? 'Name,Instagram,Website,Email,Phone,City\nJane Photo,@janephoto,janephoto.com,jane@x.com,540-555-0100,Blacksburg'
            : '@photographer_va\nhttps://instagram.com/another.photographer/'
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="h-10 px-5" disabled={isPending || text.trim() === ''}>
          {isPending ? 'Importing…' : 'Import'}
        </Button>
        {result && (
          <p role="status" className={result.error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
            {result.error ?? summary(result)}
          </p>
        )}
      </div>
    </form>
  )
}
