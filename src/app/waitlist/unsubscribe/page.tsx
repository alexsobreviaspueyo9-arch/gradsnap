import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { EditorialHeader } from '@/components/landing/editorial/editorial-header'
import { SiteFooter } from '@/components/brand/site-footer'

export const metadata: Metadata = {
  title: 'Unsubscribe | GradSnap',
  robots: { index: false },
}

// One-click unsubscribe from the link in the waitlist welcome email. The token
// is an unguessable UUID, so acting on it here is safe; it's reversible by
// rejoining the waitlist.
export const dynamic = 'force-dynamic'

const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6'

async function unsubscribe(token: string | undefined): Promise<boolean> {
  if (!token) return false
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('unsubscribe_waitlist', { p_token: token })
  if (error) {
    console.error('unsubscribe_waitlist failed:', error)
    return false
  }
  return data === true
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}

export default async function WaitlistUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const token = first((await searchParams).token)
  const done = await unsubscribe(token)

  return (
    <div className="gs-editorial flex min-h-[100dvh] flex-col bg-[var(--ed-paper)]">
      <EditorialHeader />
      <main id="main" className="flex flex-1 items-center pt-16">
        <section className={`${WRAP} py-20 sm:py-28`}>
          <h1 className="ed-display text-[color:var(--ed-ink)]" style={{ fontSize: 'clamp(2rem, 5vw, 3.25rem)' }}>
            {done ? "You're unsubscribed." : 'Link not recognised'}
          </h1>
          <p className="mt-6 max-w-md text-lg text-[color:var(--ed-ink-2)]">
            {done
              ? "We won't email you about the GradSnap launch again. Changed your mind? Join the waitlist anytime."
              : 'This unsubscribe link is invalid or has expired. If you keep getting emails, reply to one and we will remove you.'}
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
