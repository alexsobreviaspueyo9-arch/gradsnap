import { EditorialHeader } from '@/components/landing/editorial/editorial-header'
import { EditorialHero } from '@/components/landing/editorial/editorial-hero'
import { EditorialMarquee } from '@/components/landing/editorial/editorial-marquee'
import { EditorialHowItWorks } from '@/components/landing/editorial/editorial-how-it-works'
import { EditorialFaq } from '@/components/landing/editorial/editorial-faq'
import { SiteFooter } from '@/components/brand/site-footer'
import { PILOT_NOTE } from '@/components/brand/pilot-note'
import { TrackLandingViewed } from '@/components/analytics/track-landing-viewed'

export default function HomePage() {
  // Pilot note is legally required while GradSnap charges nothing.
  const showPilot = process.env.PAYMENTS_ENABLED !== 'true'
  return (
    <div className="gs-editorial flex flex-col bg-[var(--ed-paper)]">
      <TrackLandingViewed />
      <EditorialHeader />
      <main id="main">
        <EditorialHero />
        <EditorialMarquee />
        {showPilot ? (
          <p className="bg-[var(--ed-paper)] px-4 pb-14 text-center font-mono text-sm text-[color:var(--ed-ink-2)]">
            {PILOT_NOTE}
          </p>
        ) : null}
        <EditorialHowItWorks />
        <EditorialFaq />
      </main>
      <SiteFooter />
    </div>
  )
}
