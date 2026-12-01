import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatZonedDateTime, slotDateTime } from '@/lib/date'
import { DeliveryReview } from '@/components/account/delivery-review'

export const metadata: Metadata = { title: 'Your photos — GradSnap' }

export default async function ClientSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: delivery } = await supabase
    .from('deliveries')
    .select('id, booking_id, status, issue_note')
    .eq('id', id)
    .single()
  if (!delivery) notFound()

  const { data: booking } = await supabase
    .from('bookings')
    .select('slot_id, occurrence_start')
    .eq('id', delivery.booking_id)
    .single()
  const { data: slot } = booking
    ? await supabase
        .from('availability_slots')
        .select('photographer_id, date, start_time, starts_at, place_name')
        .eq('id', booking.slot_id)
        .single()
    : { data: null }
  const { data: photographer } = slot
    ? await supabase.from('photographer_profiles').select('display_name').eq('id', slot.photographer_id).single()
    : { data: null }

  const startsAtISO =
    booking?.occurrence_start ?? slot?.starts_at ?? (slot ? slotDateTime(slot.date, slot.start_time).toISOString() : '')

  const { data: files } = await supabase
    .from('delivery_files')
    .select('storage_path, filename')
    .eq('delivery_id', delivery.id)
  const paths = (files ?? []).map((f) => f.storage_path)
  let signed: { url: string; filename: string }[] = []
  if (paths.length > 0) {
    const { data } = await supabase.storage.from('deliveries').createSignedUrls(paths, 3600)
    signed = (data ?? [])
      .map((s, i) => ({ url: s.signedUrl ?? '', filename: files![i]?.filename ?? `photo-${i + 1}.jpg` }))
      .filter((s) => s.url)
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-[-0.03em]">
        Photos from {photographer?.display_name ?? 'your photographer'}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {startsAtISO ? formatZonedDateTime(new Date(startsAtISO)) : 'Your session'}
        {slot?.place_name ? ` · ${slot.place_name}` : ''}
      </p>

      {delivery.status === 'submitted' ? (
        <div className="mt-6">
          <DeliveryReview bookingId={delivery.booking_id} />
        </div>
      ) : delivery.status === 'approved' ? (
        <p className="mt-6 rounded-2xl border border-border bg-success-fill px-4 py-3 text-sm text-success">
          You approved these photos.
        </p>
      ) : delivery.status === 'issue_reported' ? (
        <div className="mt-6 rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-sm">
          <p className="font-semibold">You reported a problem</p>
          {delivery.issue_note ? <p className="mt-1 text-muted-foreground">{delivery.issue_note}</p> : null}
          <p className="mt-1 text-muted-foreground">Your photographer will re-upload and submit again.</p>
        </div>
      ) : null}

      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {signed.map((s, i) => (
          <li key={i} className="group relative aspect-square overflow-hidden rounded-xl border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.url} alt="" loading="lazy" className="size-full object-cover" />
            <a
              href={s.url}
              download={s.filename}
              className="absolute bottom-1 right-1 rounded-full bg-foreground/60 px-2 py-1 text-xs font-semibold text-background opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            >
              Download
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
