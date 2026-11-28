import { EditorialHeader } from '@/components/landing/editorial/editorial-header'
import { EditorialHero } from '@/components/landing/editorial/editorial-hero'
import { EditorialMarquee } from '@/components/landing/editorial/editorial-marquee'
import { EditorialHowItWorks } from '@/components/landing/editorial/editorial-how-it-works'
import { EditorialFaq } from '@/components/landing/editorial/editorial-faq'
import { SiteFooter } from '@/components/brand/site-footer'
import { TrackLandingViewed } from '@/components/analytics/track-landing-viewed'

export default function HomePage() {
  // Pilot note is legally required while GradSnap charges nothing.
  const showPilot = process.env.PAYMENTS_ENABLED !== 'true'
  return (
    <div className="gs-editorial flex flex-col bg-[var(--ed-paper)]">
      <TrackLandingViewed />
      <EditorialHeader />
      <main id="main">
        <EditorialHero showPilot={showPilot} />
        <EditorialMarquee />
        <EditorialHowItWorks />
        <EditorialFaq />
      </main>
      <SiteFooter />
    </div>
  )
}
