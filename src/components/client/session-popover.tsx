'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { clientFee, totalPrice, sessionPriceFor } from '@/lib/fees'
import { zonedDateTime } from '@/lib/date'
import type { CalendarSlotRow } from '@/lib/client-calendar'

const TZ = 'America/New_York'
const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

function timeOf(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
// Labels the clicked occurrence (recurring) or the slot's own date (single).
function whenLabel(slot: CalendarSlotRow, occurrenceStart: string | null): string {
  const start = occurrenceStart
    ? new Date(occurrenceStart)
    : zonedDateTime(slot.slot_date, slot.start_time.slice(0, 5))
  const durMin = timeOf(slot.end_time) - timeOf(slot.start_time)
  const end = new Date(start.getTime() + durMin * 60_000)
  const day = start.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' })
  const t = (d: Date) => d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  return `${day} · ${t(start)} – ${t(end)}`
}

export function SessionPopover({
  slot,
  color,
  paymentsEnabled,
  reserving,
  anchor,
  occurrenceStart,
  readOnly = false,
  onReserve,
  onClose,
}: {
  slot: CalendarSlotRow
  color: { bg: string; text: string }
  paymentsEnabled: boolean
  reserving: boolean
  anchor: { x: number; y: number } | null
  occurrenceStart: string | null
  readOnly?: boolean
  onReserve: () => void
  onClose: () => void
}) {
  const supabase = createClient()
  const [photos, setPhotos] = useState<{ id: string; image_url: string }[]>([])
  const [enlarged, setEnlarged] = useState<string | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  // Anchor to the clicked event on desktop; stay a bottom sheet on phones.
  const [isDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches
  )
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useLayoutEffect(() => {
    if (!isDesktop || !anchor || !cardRef.current) return
    const r = cardRef.current.getBoundingClientRect()
    const pad = 12
    setPos({
      left: Math.max(pad, Math.min(anchor.x + 8, window.innerWidth - r.width - pad)),
      top: Math.max(pad, Math.min(anchor.y + 8, window.innerHeight - r.height - pad)),
    })
  }, [anchor, isDesktop])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let active = true
    supabase
      .rpc('public_portfolio', { p_photographer_id: slot.photographer_id })
      .then(({ data }) => {
        if (active && data) setPhotos(data.slice(0, 6))
      })
    return () => {
      active = false
    }
  }, [supabase, slot.photographer_id])

  // Session price = hourly rate × this slot's duration (in hours).
  const durationHours = (timeOf(slot.end_time) - timeOf(slot.start_time)) / 60
  const price =
    slot.hourly_rate_cents != null ? sessionPriceFor(slot.hourly_rate_cents, durationHours) : null
  const socials = [
    slot.instagram_url ? { label: 'Instagram', url: slot.instagram_url } : null,
    slot.tiktok_url ? { label: 'TikTok', url: slot.tiktok_url } : null,
  ].filter((s): s is { label: string; url: string } => s !== null)

  return (
    <>
    <div className="fixed inset-0 z-50 bg-black/30 sm:bg-black/5" onClick={onClose}>
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${slot.photographer_name ?? 'Photographer'} photography session`}
        style={isDesktop && pos ? { left: pos.left, top: pos.top } : undefined}
        className={`fixed bottom-0 left-0 right-0 max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-6 sm:bottom-auto sm:left-auto sm:right-auto sm:w-[26rem] sm:rounded-3xl sm:shadow-xl ${
          isDesktop && !pos ? 'invisible' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span aria-hidden className="mt-1 size-4 shrink-0 rounded" style={{ background: color.bg }} />
          <h2 className="flex-1 text-xl font-bold tracking-[-0.03em]">
            {slot.photographer_name ?? 'Photographer'} photography session
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-m-2 flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            <X className="size-5" />
          </button>
        </div>

        <p className="mt-3 text-sm font-medium">{whenLabel(slot, occurrenceStart)}</p>
        {slot.place_name ? <p className="text-sm text-muted-foreground">{slot.place_name}</p> : null}

        {price != null ? (
          <p className="mt-3 text-sm">
            {usd(price)} session + {usd(clientFee(price))} service fee ·{' '}
            <span className="font-semibold">{usd(totalPrice(price))} total</span>
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Price set by the photographer.</p>
        )}

        <hr className="my-4 border-[color:var(--dash-accent)]/10" />

        <div className="flex items-center gap-3">
          {slot.avatar_url ? (
            <Image
              src={slot.avatar_url}
              alt=""
              width={44}
              height={44}
              className="size-11 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-full bg-secondary font-bold">
              {(slot.photographer_name ?? 'P').charAt(0)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{slot.photographer_name}</p>
            {slot.hourly_rate_cents != null ? (
              <p className="text-sm font-semibold text-[color:var(--dash-accent)]">
                {usd(slot.hourly_rate_cents / 100)} / hour
              </p>
            ) : null}
            {slot.specialty ? (
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                {slot.specialty}
              </p>
            ) : null}
          </div>
        </div>
        {slot.bio ? <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{slot.bio}</p> : null}

        {socials.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[color:var(--dash-accent)]/20 px-3 py-1 text-sm font-medium hover:bg-secondary"
              >
                {s.label}
              </a>
            ))}
          </div>
        ) : null}

        {photos.length > 0 ? (
          <div className="mt-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
              Recent sessions
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {photos.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEnlarged(p.image_url)}
                  aria-label="Enlarge photo"
                  className="relative h-24 overflow-hidden rounded-xl bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]"
                >
                  <Image src={p.image_url} alt="" fill sizes="120px" loading="lazy" className="object-cover" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {readOnly ? (
          <p className="mt-5 rounded-[var(--radius-control)] bg-[color:var(--dash-accent)]/8 px-4 py-3 text-center text-sm font-medium capitalize">
            {slot.status}
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={onReserve}
              disabled={reserving}
              className="mt-5 flex h-14 w-full items-center justify-center rounded-[var(--radius-control)] bg-[var(--dash-orange)] text-base font-bold text-[color:var(--dash-ink)] transition-colors hover:bg-[var(--dash-orange-hover)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]"
            >
              {reserving ? 'Reserving…' : 'Reserve session'}
            </button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {paymentsEnabled
                ? "You'll pay securely with Stripe. Your session is held once payment goes through."
                : 'Payments open soon. Reserving will be available then.'}
            </p>
          </>
        )}
      </div>
    </div>
    {enlarged ? (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
        onClick={() => setEnlarged(null)}
        role="dialog"
        aria-label="Enlarged photo"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- lightbox, arbitrary storage URL */}
        <img src={enlarged} alt="" className="max-h-[90dvh] max-w-full rounded-lg object-contain" />
      </div>
    ) : null}
    </>
  )
}
