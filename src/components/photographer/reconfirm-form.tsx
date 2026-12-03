'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { reconfirmSession } from '@/app/reconfirm/[token]/actions'

export function ReconfirmForm({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle')
  const [isPending, startTransition] = useTransition()

  function handleReconfirm() {
    startTransition(async () => {
      const res = await reconfirmSession(token)
      setState(res.ok ? 'done' : 'error')
    })
  }

  if (state === 'done') {
    return <p className="font-semibold text-foreground">Thanks — your session is reconfirmed. See you there.</p>
  }

  return (
    <div className="space-y-3">
      <Button type="button" onClick={handleReconfirm} disabled={isPending} className="h-11 px-5">
        {isPending ? 'Reconfirming…' : "Yes, I'll be there"}
      </Button>
      {state === 'error' && (
        <p className="text-sm text-destructive">
          We couldn&apos;t reconfirm this link. It may have expired or already been used.
        </p>
      )}
    </div>
  )
}
