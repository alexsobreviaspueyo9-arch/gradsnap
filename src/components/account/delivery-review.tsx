'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { approveDelivery, reportDeliveryIssue } from '@/app/account/sessions/actions'

export function DeliveryReview({ bookingId }: { bookingId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [note, setNote] = useState('')

  async function approve() {
    setBusy(true)
    const res = await approveDelivery(bookingId)
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Photos approved')
    router.refresh()
  }

  async function report() {
    if (note.trim().length === 0) return toast.error('Please describe the problem.')
    setBusy(true)
    const res = await reportDeliveryIssue(bookingId, note.trim().slice(0, 1000))
    setBusy(false)
    if ('error' in res) return toast.error(res.error)
    toast.success('Problem reported')
    router.refresh()
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      {reporting ? (
        <div className="flex flex-col gap-3">
          <label htmlFor="issue" className="text-sm font-semibold">
            What&apos;s the problem?
          </label>
          <Textarea
            id="issue"
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tell your photographer what needs changing…"
            rows={4}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReporting(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" onClick={report} disabled={busy || note.trim().length === 0}>
              Send to photographer
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Happy with your photos? Approve them, or let your photographer know if something&apos;s off.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setReporting(true)} disabled={busy}>
              Report a problem
            </Button>
            <Button type="button" onClick={approve} disabled={busy}>
              Approve photos
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
