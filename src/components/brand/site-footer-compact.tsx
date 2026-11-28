import Link from 'next/link'
import { CREDITS_PATH } from '@/lib/site'
import { SITE_CONTACT } from '@/config/site'

// Compact one-row footer for logged-in app screens (dashboards, admin). Uses the
// app tokens, not the dark marquee footer. No Terms/Privacy links (those routes
// do not exist yet).
const linkClass =
  'inline-flex min-h-11 items-center transition-colors duration-500 hover:text-foreground'

export function SiteFooterCompact() {
  return (
    <footer className="border-t border-border">
      <nav
        aria-label="Footer"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-4 text-sm text-muted-foreground sm:px-6"
      >
        <span>&copy; {new Date().getFullYear()} GradSnap&trade;</span>
        <Link href={CREDITS_PATH} className={linkClass}>
          Photo credits
        </Link>
        <Link href={SITE_CONTACT.path} className={linkClass}>
          Contact
        </Link>
      </nav>
    </footer>
  )
}
