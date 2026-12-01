import Link from 'next/link'
import { Check } from 'lucide-react'

export function BookingSuccess({
  photographerName,
  when,
  place,
  conversationId,
}: {
  photographerName: string
  when: string
  place: string | null
  conversationId: string | null
}) {
  return (
    <section className="mb-4 rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--dash-orange)]">
          <Check className="size-5 text-[color:var(--dash-ink)]" strokeWidth={3} />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-[-0.03em]">
            Payment received. You&apos;re booked with {photographerName}.
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {when}
            {place ? ` · ${place}` : ''}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {conversationId ? (
              <Link
                href={`/client/messages?conversation=${conversationId}`}
                className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-[var(--dash-orange)] px-5 text-sm font-bold text-[color:var(--dash-ink)] hover:bg-[var(--dash-orange-hover)]"
              >
                Open chat
              </Link>
            ) : null}
            <Link
              href="/client/sessions"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-[color:var(--dash-accent)]/20 px-5 text-sm font-semibold hover:bg-secondary"
            >
              View in Sessions
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
