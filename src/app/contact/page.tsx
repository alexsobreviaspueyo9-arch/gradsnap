import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { CONTACT_PATH } from '@/lib/site'
import { SITE_CONTACT, SITE_FOUNDER_PHOTO, SITE_SOCIALS } from '@/config/site'
import { EditorialHeader } from '@/components/landing/editorial/editorial-header'
import { SiteFooter } from '@/components/brand/site-footer'

export const metadata: Metadata = {
  title: 'Contact | GradSnap',
  description: 'Meet the team behind GradSnap and get in touch.',
  alternates: { canonical: CONTACT_PATH },
}

const rows = [
  { label: 'Email', value: SITE_CONTACT.email, href: SITE_CONTACT.email ? `mailto:${SITE_CONTACT.email}` : null },
  { label: 'Instagram', value: SITE_SOCIALS.instagram, href: SITE_SOCIALS.instagram || null },
  { label: 'TikTok', value: SITE_SOCIALS.tiktok, href: SITE_SOCIALS.tiktok || null },
]

export default function ContactPage() {
  return (
    <div className="gs-editorial flex min-h-[100dvh] flex-col bg-[var(--ed-paper)]">
      <EditorialHeader />
      <main id="main" className="flex-1 px-4 pb-16 pt-24 sm:px-6">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-2 md:items-start">
          {SITE_FOUNDER_PHOTO ? (
            <Image
              src={SITE_FOUNDER_PHOTO}
              alt="Toni and Alex, the GradSnap founders"
              width={720}
              height={720}
              className="w-full rounded-3xl object-cover"
            />
          ) : (
            <div
              className="flex aspect-square w-full items-center justify-center rounded-3xl"
              style={{ backgroundColor: 'color-mix(in srgb, var(--ed-maroon-900) 8%, transparent)' }}
            >
              <span className="ed-meta text-[color:var(--ed-ink-2)]">Photo coming soon</span>
            </div>
          )}

          <div>
            <h1
              className="ed-display text-[color:var(--ed-ink)]"
              style={{ fontSize: 'clamp(2.5rem, 6vw, 4rem)' }}
            >
              Make graduation a moment
            </h1>
            <p className="mt-4 text-lg text-[color:var(--ed-ink-2)]">
              GradSnap exists to make graduation feel as big as it is by connecting graduating
              students with local photographers who shoot at the places that matter on campus.
              Booking is simple, the photographers are local, and the photos are yours to keep.
            </p>

            <div className="mt-8">
              {rows.map((r) => (
                <div
                  key={r.label}
                  className="flex items-center justify-between gap-4 border-t border-[var(--ed-line)] py-3"
                >
                  <span className="ed-meta text-[color:var(--ed-ink-2)]">{r.label}</span>
                  {r.href ? (
                    <a
                      href={r.href}
                      {...(r.label === 'Email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                      className="font-bold text-[color:var(--ed-ink)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
                    >
                      {r.value}
                    </a>
                  ) : (
                    <span className="text-[color:var(--ed-ink-2)]">Coming soon</span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              {SITE_CONTACT.email ? (
                <a
                  href={`mailto:${SITE_CONTACT.email}`}
                  className="inline-flex min-h-11 items-center rounded-full bg-[var(--ed-orange)] px-5 text-base font-bold text-[color:var(--ed-ink)] hover:bg-[var(--ed-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-ink)]"
                >
                  Email us
                </a>
              ) : null}
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--ed-maroon-900)] px-5 text-base font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
              >
                Back to home
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
