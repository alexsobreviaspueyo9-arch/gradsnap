import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatZonedDateTime, slotDateTime } from '@/lib/date'
import { DeliveryUploader } from '@/components/photographer/delivery-uploader'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Session — GradSnap' }

const STEPS = ['Booked', 'Photos submitted', 'Client review', 'Approved'] as const
function stepIndex(status: string): number {
  if (status === 'approved') return 3
  if (status === 'submitted' || status === 'issue_reported') return 2
  return 0
}

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ bookingId: string }>
}) {
  const { bookingId } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: delivery } = await supabase
    .from('deliveries')
    .select('id, status, submitted_at, review_deadline, approved_at, issue_note')
    .eq('booking_id', bookingId)
    .single()
  if (!delivery) notFound()

  const { data: booking } = await supabase
    .from('bookings')
    .select('slot_id, client_id, occurrence_start')
    .eq('id', bookingId)
    .single()
  const { data: slot } = booking
    ? await supabase
        .from('availability_slots')
        .select('photographer_id, date, start_time, starts_at, place_name')
        .eq('id', booking.slot_id)
        .single()
    : { data: null }
  const { data: client } = booking
    ? await supabase.from('profiles').select('full_name').eq('id', booking.client_id).single()
    : { data: null }
  const { data: conversation } = slot
    ? await supabase
        .from('conversations')
        .select('id')
        .eq('photographer_id', slot.photographer_id)
        .eq('client_id', booking!.client_id)
        .maybeSingle()
    : { data: null }

  const startsAtISO =
    booking?.occurrence_start ?? slot?.starts_at ?? (slot ? slotDateTime(slot.date, slot.start_time).toISOString() : '')

  const { count: fileCount } = await supabase
    .from('delivery_files')
    .select('id', { count: 'exact', head: true })
    .eq('delivery_id', delivery.id)

  const isOpen = delivery.status === 'awaiting_photos' || delivery.status === 'issue_reported'
  const current = stepIndex(delivery.status)

  // Read-only gallery for submitted/approved: signed URLs created server-side.
  let signed: string[] = []
  if (!isOpen) {
    const { data: files } = await supabase
      .from('delivery_files')
      .select('storage_path')
      .eq('delivery_id', delivery.id)
    const paths = (files ?? []).map((f) => f.storage_path)
    if (paths.length > 0) {
      const { data } = await supabase.storage.from('deliveries').createSignedUrls(paths, 3600)
      signed = (data ?? []).map((s) => s.signedUrl).filter((u): u is string => Boolean(u))
    }
  }

  return (
    <div>
      <Link
        href="/photographer/sessions"
        className="mb-4 inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline underline-offset-4"
      >
        ← Sessions
      </Link>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.03em]">{client?.full_name ?? 'A client'}</h1>
            <p className="mt-1 text-muted-foreground">
              {startsAtISO ? formatZonedDateTime(new Date(startsAtISO)) : 'Date TBD'}
              {slot?.place_name ? ` · ${slot.place_name}` : ''}
            </p>
          </div>
          {conversation ? (
            <Link
              href={`/photographer/messages?conversation=${conversation.id}`}
              className="inline-flex min-h-11 items-center rounded-[10px] border border-input px-4 text-sm font-semibold hover:bg-secondary"
            >
              Message client
            </Link>
          ) : null}
        </div>

        {/* Status timeline */}
        <ol className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2 text-sm">
              <span
                className={cn(
                  'flex size-5 items-center justify-center rounded-full text-xs',
                  i < current
                    ? 'bg-[var(--dash-accent)] text-white'
                    : i === current
                      ? 'bg-[var(--dash-orange)] text-[color:var(--dash-ink)]'
                      : 'bg-[color:rgba(134,31,65,0.2)] text-[color:var(--dash-accent)]',
                )}
                aria-hidden
              >
                {i + 1}
              </span>
              <span className={i <= current ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-6">
        {delivery.status === 'issue_reported' && delivery.issue_note ? (
          <div className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-4">
            <p className="text-sm font-semibold text-destructive">Your client reported a problem</p>
            <p className="mt-1 text-sm text-foreground">{delivery.issue_note}</p>
          </div>
        ) : null}

        {isOpen ? (
          <DeliveryUploader bookingId={bookingId} deliveryId={delivery.id} existingCount={fileCount ?? 0} />
        ) : (
          <div>
            <p className="mb-3 text-sm text-muted-foreground">
              {delivery.status === 'approved'
                ? 'Your client approved these photos.'
                : 'Submitted. Your client has 48 hours to review. This is now read-only.'}
            </p>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {signed.map((url, i) => (
                <li key={i} className="aspect-square overflow-hidden rounded-xl border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" loading="lazy" className="size-full object-cover" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
