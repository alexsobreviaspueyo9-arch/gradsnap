import Link from 'next/link'
import { CREDITS_PATH } from '@/lib/site'
import { SITE_CONTACT, SITE_SOCIAL } from '@/config/site'

// Shared public footer for the editorial surface (landing, /credits, and any
// future legal pages). Self-scoped with `gs-editorial` so it carries its own
// palette anywhere. Maroon-900 ground, white text; orange only for focus rings.
// No Terms/Privacy links — those routes do not exist yet (no dead links).
const linkClass =
  'inline-flex min-h-11 items-center text-[color:var(--ed-on-dark)] transition-colors duration-500 hover:text-[color:var(--ed-on-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]'
const headingClass = 'ed-meta mb-2 text-[color:var(--ed-on-dark)]'

export function SiteFooter() {
  const year = new Date().getFullYear()
  return (
    <footer className="gs-footer gs-editorial bg-[var(--ed-maroon-900)] text-[color:var(--ed-on-dark)]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-10 md:grid-cols-4 md:gap-8">
          <div className="md:col-span-2">
            <p
              className="ed-display text-[color:var(--ed-on-dark)]"
              style={{ fontSize: 'clamp(3rem, 10vw, 7rem)' }}
            >
              GradSnap&trade;
            </p>
            <p className="mt-4 max-w-md text-[color:var(--ed-on-dark)]">
              A digital platform connecting graduating students with local photographers for
              unforgettable graduation photos.
            </p>
          </div>

          {SITE_SOCIAL.length > 0 ? (
            <nav aria-label="Social" className="flex flex-col items-start gap-1">
              <span className={headingClass}>Socials</span>
              {SITE_SOCIAL.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  {s.label}
                </a>
              ))}
            </nav>
          ) : (
            <div aria-hidden className="hidden md:block" />
          )}

          <nav aria-label="Contact" className="flex flex-col items-start gap-1">
            <span className={headingClass}>Contact</span>
            <Link href={`${SITE_CONTACT.path}#contact`} className={linkClass}>
              Contact us
            </Link>
            <a href={`mailto:${SITE_CONTACT.email}`} className={linkClass}>
              {SITE_CONTACT.email}
            </a>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-[var(--ed-line-dark)] pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6">
            <span className="text-[color:var(--ed-on-dark)]">&copy; {year} GradSnap</span>
            <Link href={CREDITS_PATH} className={linkClass}>
              Photo credits
            </Link>
            <Link href={SITE_CONTACT.path} className={linkClass}>
              Contact
            </Link>
          </nav>
          <p className="max-w-md text-[color:var(--ed-on-dark)]">
            GradSnap is an independent service and is not affiliated with or endorsed by Virginia
            Tech.
          </p>
        </div>
      </div>
    </footer>
  )
}
