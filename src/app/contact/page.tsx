import type { Metadata } from 'next'
import Image from 'next/image'
import { CONTACT_PATH, WAITLIST_PATH } from '@/lib/site'
import { SITE_CONTACT } from '@/config/site'
import { EditorialHeader } from '@/components/landing/editorial/editorial-header'
import { SignupCta } from '@/components/landing/editorial/signup-cta'
import { SiteFooter } from '@/components/brand/site-footer'
import { Em, H2_SIZE } from '@/components/contact/emphasis'
import { ValuesAccordion } from '@/components/contact/values-accordion'
import { ContactForm } from '@/components/contact/contact-form'

export const metadata: Metadata = {
  title: 'Who we are | GradSnap',
  description: 'Why we started GradSnap, what we believe, and how to get in touch.',
  alternates: { canonical: CONTACT_PATH },
}

const PHOTOS = [
  { src: '/story/stadium.jpg', alt: 'Graduates celebrating with champagne on a stadium field', pos: 'object-center' },
  // object-bottom crops the screenshot overlay at the top of this photo.
  { src: '/story/burruss.jpg', alt: 'A graduate raising her cap in front of a stone campus building', pos: 'object-bottom' },
  { src: '/story/pylons.jpg', alt: 'A graduate posing at the campus pylons', pos: 'object-center' },
]

const NOTE = [
  'Graduation is one of the few days you will want to look back on for the rest of your life. Getting the photos should not be the stressful part.',
  'Right now it usually is. You scroll through Instagram, message photographers one by one, wait for replies, try to work out what things cost, and hope a good slot is still open by the time someone answers.',
  'We started GradSnap to fix that. Pick a time, see the local photographers who are actually free, and book in a few minutes. And for photographers, a simple way to fill their spring calendar without chasing messages.',
  "Congratulations on getting here. Let's make sure you have the photos to prove it.",
]

const GOALS = [
  { n: '01', text: 'Booking your session takes minutes, not days of messages.' },
  { n: '02', text: 'Sessions that happen as planned, with as few cancellations as possible.' },
  { n: '03', text: 'Photographers paid on time, every time.' },
]

const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6'
const EYEBROW_DARK = 'ed-meta text-[color:var(--ed-orange)]'
const EYEBROW_LIGHT = 'ed-meta text-[color:var(--ed-maroon-700)]'
const H2 = 'ed-display text-[color:var(--ed-ink)]'

export default function ContactPage() {
  return (
    <div className="gs-editorial flex min-h-[100dvh] flex-col bg-[var(--ed-paper)]">
      <EditorialHeader />
      <main id="main" className="flex-1 pt-16">
        {/* 1. Intro band (the page's only h1). */}
        <section className="bg-[var(--ed-maroon-900)] py-20 sm:py-28">
          <div className={WRAP}>
            <p className={EYEBROW_DARK}>Who we are</p>
            <h1 className="ed-display mt-6 max-w-4xl text-[color:var(--ed-on-dark)]" style={{ fontSize: 'clamp(2.5rem, 7vw, 5rem)' }}>
              A simpler way to book your graduation <Em onDark>photos.</Em>
            </h1>
            <SignupCta
              href={WAITLIST_PATH}
              role="client"
              className="mt-10 inline-flex min-h-11 items-center rounded-full bg-[var(--ed-orange)] px-6 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:bg-[var(--ed-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-on-dark)]"
            >
              Join the waitlist
            </SignupCta>
          </div>
        </section>

        {/* 2. Where you belong + photos. */}
        <section className="py-20 sm:py-28">
          <div className={WRAP}>
            <div className="grid gap-6 md:grid-cols-2 md:items-end md:gap-12">
              <h2 className={H2} style={H2_SIZE}>
                The best memories are made where you <Em>belong.</Em>
              </h2>
              <p className="max-w-xl text-lg text-[color:var(--ed-ink-2)]">
                The spots you walked past every day for four years deserve better than a rushed phone photo. Every
                graduate should be able to get great photos there, without the back-and-forth.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:gap-6 md:grid-cols-3">
              {PHOTOS.map((p) => (
                <div key={p.src} className="ed-photo relative aspect-[4/5] rounded-3xl">
                  <Image src={p.src} alt={p.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className={`object-cover ${p.pos}`} />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Co-founder note. */}
        <section className="border-t border-[var(--ed-line)] py-20 sm:py-28">
          <div className={`${WRAP} grid gap-10 md:grid-cols-[1fr_1.5fr] md:gap-16`}>
            <h2 className={H2} style={H2_SIZE}>
              A note from our <Em>co-founder</Em>
            </h2>
            <div>
              <div className="space-y-6 text-xl leading-relaxed text-[color:var(--ed-ink)] sm:text-2xl">
                {NOTE.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>
              <div className="mt-10 border-t border-[var(--ed-line)] pt-6">
                <p className="text-lg font-bold text-[color:var(--ed-ink)]">Anthony Liberatore</p>
                <p className="text-base text-[color:var(--ed-ink-2)]">Co-founder, GradSnap</p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Mission band: a tint of the existing orange, not a new colour. */}
        <section className="py-20 sm:py-28" style={{ backgroundColor: 'color-mix(in srgb, var(--ed-orange) 14%, var(--ed-paper))' }}>
          <div className={WRAP}>
            <p className={EYEBROW_LIGHT}>Our mission</p>
            <p className="ed-display mt-6 max-w-5xl text-[color:var(--ed-ink)]" style={{ fontSize: 'clamp(1.75rem, 4.5vw, 3.25rem)', lineHeight: 1.1 }}>
              Make it easy for every graduate to book a photographer they can trust, and help local photographers build
              a steady business doing what they love.
            </p>
          </div>
        </section>

        {/* 5. Values. */}
        <section aria-label="What we stand for" className="py-20 sm:py-28">
          <div className={WRAP}>
            <ValuesAccordion />
          </div>
        </section>

        {/* 6. Goals. */}
        <section className="pb-20 sm:pb-28">
          <div className={WRAP}>
            <h2 className={H2} style={H2_SIZE}>
              What we are working toward
            </h2>
            <ol className="mt-10 border-b border-[var(--ed-line)]">
              {GOALS.map((g) => (
                <li key={g.n} className="grid grid-cols-[3rem_1fr] gap-2 border-t border-[var(--ed-line)] py-6 sm:grid-cols-[4rem_1fr]">
                  <span className="ed-meta pt-1.5 text-[color:var(--ed-maroon-700)]">{g.n}</span>
                  <span className="text-xl font-bold text-[color:var(--ed-ink)] sm:text-2xl">{g.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 7. Contact. */}
        <section id="contact" className="scroll-mt-16 bg-[var(--ed-maroon-900)] py-20 sm:py-28">
          <div className={`${WRAP} grid gap-12 md:grid-cols-2 md:gap-16`}>
            <div>
              <p className={EYEBROW_DARK}>Contact us</p>
              <h2 className="ed-display mt-6 text-[color:var(--ed-on-dark)]" style={H2_SIZE}>
                Questions? We would love to <Em onDark>hear</Em> from you.
              </h2>
              <p className="mt-6 max-w-md text-lg text-[color:var(--ed-on-dark-2)]">
                Students, parents and photographers: send us a message and we will get back to you.
              </p>
              <a
                href={`mailto:${SITE_CONTACT.email}`}
                // Inline colour: in some browsers a stylesheet rule turned this link dark.
                style={{ color: 'var(--ed-on-dark)' }}
                className="mt-6 inline-flex min-h-11 items-center text-lg font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
              >
                {SITE_CONTACT.email}
              </a>
            </div>
            <ContactForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
