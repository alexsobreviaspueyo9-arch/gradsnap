'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { clientFee, totalPrice } from '@/lib/fees'
import { zonedDateTime } from '@/lib/date'
import type { CalendarSlotRow } from '@/lib/client-calendar'

const TZ = 'America/New_York'
const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

function whenLabel(date: string, start: string, end: string): string {
  const s = zonedDateTime(date, start.slice(0, 5))
  const e = zonedDateTime(date, end.slice(0, 5))
  const day = s.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' })
  const t = (d: Date) =>
    d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  return `${day} · ${t(s)} – ${t(e)}`
}

export function SessionPopover({
  slot,
  color,
  paymentsEnabled,
  reserving,
  onReserve,
  onClose,
}: {
  slot: CalendarSlotRow
  color: { bg: string; text: string }
  paymentsEnabled: boolean
  reserving: boolean
  onReserve: () => void
  onClose: () => void
}) {
  const supabase = createClient()
  const [photos, setPhotos] = useState<{ id: string; image_url: string }[]>([])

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
        if (active && data) setPhotos(data.slice(0, 3))
      })
    return () => {
      active = false
    }
  }, [supabase, slot.photographer_id])

  const price = slot.base_price
  const socials = [
    slot.instagram_url ? { label: 'Instagram', url: slot.instagram_url } : null,
    slot.tiktok_url ? { label: 'TikTok', url: slot.tiktok_url } : null,
  ].filter((s): s is { label: string; url: string } => s !== null)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${slot.photographer_name ?? 'Photographer'} photography session`}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-6 sm:rounded-3xl"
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

        <p className="mt-3 text-sm font-medium">{whenLabel(slot.slot_date, slot.start_time, slot.end_time)}</p>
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
                <div key={p.id} className="relative h-24 overflow-hidden rounded-xl bg-secondary">
                  <Image src={p.image_url} alt="" fill sizes="120px" loading="lazy" className="object-cover" />
                </div>
              ))}
            </div>
          </div>
        ) : null}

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
      </div>
    </div>
  )
}
