'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { rescoreLeads } from '@/app/admin/leads/actions'

// Recomputes every lead's score from its stored signals with the current
// config. Run it after a discovery run or a scoring-config change.
export function RescoreButton() {
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  function run() {
    setMsg(null)
    startTransition(async () => {
      const result = await rescoreLeads()
      setMsg(result.error ?? `Scored ${result.scored} lead${result.scored === 1 ? '' : 's'}.`)
    })
  }

  return (
    <div className="flex items-center gap-3">
      {msg && <span className="text-sm text-muted-foreground">{msg}</span>}
      <Button type="button" variant="outline" className="h-10 px-4" disabled={isPending} onClick={run}>
        {isPending ? 'Scoring…' : 'Rescore leads'}
      </Button>
    </div>
  )
}
