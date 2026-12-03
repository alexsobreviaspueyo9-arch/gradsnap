import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/service'
import { CenteredShell } from '@/components/brand/centered-shell'
import { ReconfirmForm } from '@/components/photographer/reconfirm-form'

export const metadata: Metadata = {
  title: 'Reconfirm your session',
  robots: { index: false, follow: false },
}

const TOKEN_RE = /^[0-9a-f]{64}$/

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-card p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-[-0.03em]">{title}</h1>
      <div className="mt-3 space-y-5 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  )
}

export default async function ReconfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  if (!TOKEN_RE.test(token)) {
    return (
      <CenteredShell>
        <Panel title="This link isn't valid">
          <p>Check the link in your reminder email, or sign in to your dashboard to confirm your booking.</p>
        </Panel>
      </CenteredShell>
    )
  }

  const service = createServiceClient()
  const { data: booking } = await service
    .from('bookings')
    .select('id, status, reconfirmed_at, slot_id')
    .eq('reconfirm_token', token)
    .maybeSingle()

  if (!booking) {
    return (
      <CenteredShell>
        <Panel title="This link isn't valid">
          <p>It may have been replaced. Sign in to your dashboard to confirm your booking.</p>
        </Panel>
      </CenteredShell>
    )
  }

  if (booking.status !== 'confirmed') {
    return (
      <CenteredShell>
        <Panel title="Nothing to reconfirm">
          <p>This booking is no longer active, so there&apos;s nothing to reconfirm.</p>
        </Panel>
      </CenteredShell>
    )
  }

  const { data: slot } = await service
    .from('availability_slots')
    .select('date, start_time, photographer_id')
    .eq('id', booking.slot_id)
    .single()
  const { data: photographer } = slot
    ? await service.from('photographer_profiles').select('display_name').eq('id', slot.photographer_id).maybeSingle()
    : { data: null }

  const dateLabel = slot
    ? new Date(`${slot.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    : ''
  const timeLabel = slot ? `${slot.start_time.slice(0, 5)} (New York time)` : ''

  if (booking.reconfirmed_at) {
    return (
      <CenteredShell>
        <Panel title="Already reconfirmed">
          <p>
            Thanks — you&apos;ve reconfirmed your session{photographer?.display_name ? ` with ${photographer.display_name}` : ''}
            {dateLabel ? ` on ${dateLabel} at ${timeLabel}` : ''}.
          </p>
        </Panel>
      </CenteredShell>
    )
  }

  return (
    <CenteredShell>
      <Panel title="Reconfirm your session">
        <p>
          Your session{photographer?.display_name ? ` with ${photographer.display_name}` : ''} is coming up
          {dateLabel ? ` on ${dateLabel} at ${timeLabel}` : ''}. Let us know you&apos;ll be there.
        </p>
        <ReconfirmForm token={token} />
      </Panel>
    </CenteredShell>
  )
}
