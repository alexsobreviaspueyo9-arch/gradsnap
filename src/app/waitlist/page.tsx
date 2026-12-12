import type { Metadata } from 'next'
import { WAITLIST_PATH } from '@/lib/site'
import { isMarketId } from '@/lib/marketing/markets'
import { EditorialHeader } from '@/components/landing/editorial/editorial-header'
import { SiteFooter } from '@/components/brand/site-footer'
import { WaitlistForm } from '@/components/waitlist/waitlist-form'

export const metadata: Metadata = {
  title: 'Join the waitlist | GradSnap',
  description: "Be the first to know when GradSnap launches where you are.",
  alternates: { canonical: WAITLIST_PATH },
}

const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6'

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const sp = await searchParams
  const marketParam = first(sp.market)
  const market = isMarketId(marketParam) ? marketParam : null
  const utm = {
    source: first(sp.utm_source),
    medium: first(sp.utm_medium),
    campaign: first(sp.utm_campaign),
  }

  return (
    <div className="gs-editorial flex min-h-[100dvh] flex-col bg-[var(--ed-paper)]">
      <EditorialHeader />
      <main id="main" className="flex-1 pt-16">
        <section className="bg-[var(--ed-maroon-900)] py-20 sm:py-28">
          <div className={`${WRAP} grid gap-12 md:grid-cols-2 md:gap-16`}>
            <div>
              <p className="ed-meta text-[color:var(--ed-orange)]">The waitlist</p>
              <h1
                className="ed-display mt-6 text-[color:var(--ed-on-dark)]"
                style={{ fontSize: 'clamp(2.5rem, 7vw, 5rem)' }}
              >
                Be first in line.
              </h1>
              <p className="mt-6 max-w-md text-lg text-[color:var(--ed-on-dark-2)]">
                Join the waitlist and we&apos;ll let you know the moment GradSnap is ready to use where you are.
              </p>
            </div>
            <WaitlistForm utm={utm} market={market} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
