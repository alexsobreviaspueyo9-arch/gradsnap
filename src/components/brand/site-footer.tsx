import Link from 'next/link'
import { CONTACT_EMAIL, CONTACT_PATH, CREDITS_PATH } from '@/lib/site'

// Shared public footer for the editorial surface (landing, /credits, and any
// future legal pages). Self-scoped with `gs-editorial` so it carries its own
// palette anywhere. Maroon-950 ground, white text; orange only for focus rings.
// No Terms/Privacy links — those routes do not exist yet (no dead links).
const linkClass =
  'inline-flex min-h-11 items-center text-[color:var(--ed-on-dark-2)] transition-colors duration-500 hover:text-[color:var(--ed-on-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]'

export function SiteFooter() {
  const year = new Date().getFullYear()
  return (
    <footer className="gs-editorial bg-[var(--ed-maroon-950)] text-[color:var(--ed-on-dark)]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-10 md:grid-cols-4 md:gap-8">
          <div className="md:col-span-3">
            <p
              className="ed-display text-[color:var(--ed-on-dark)]"
              style={{ fontSize: 'clamp(3rem, 10vw, 7rem)' }}
            >
              GradSnap&trade;
            </p>
            <p className="mt-4 max-w-md text-[color:var(--ed-on-dark-2)]">
              A digital platform connecting graduating students with local photographers for
              unforgettable graduation photos.
            </p>
          </div>
          <nav aria-label="Contact" className="flex flex-col items-start gap-1">
            <span className="ed-meta mb-2 text-[color:var(--ed-on-dark-2)]">Contact</span>
            <Link href={CONTACT_PATH} className={linkClass}>
              Contact us
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
              {CONTACT_EMAIL}
            </a>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-[var(--ed-line-dark)] pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6">
            <span className="text-[color:var(--ed-on-dark-2)]">&copy; {year} GradSnap</span>
            <Link href={CREDITS_PATH} className={linkClass}>
              Photo credits
            </Link>
            <Link href={CONTACT_PATH} className={linkClass}>
              Contact
            </Link>
          </nav>
          <p className="max-w-md text-[color:var(--ed-on-dark-2)]">
            GradSnap is an independent service and is not affiliated with or endorsed by Virginia
            Tech.
          </p>
        </div>
      </div>
    </footer>
  )
}
