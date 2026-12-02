'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'
import { SignupCta } from './signup-cta'

// Center links (evenly spaced) between the wordmark and the auth actions. They
// smooth-scroll to landing sections; Contact us goes to /contact. On phones the
// three links collapse into a hamburger menu so nothing overflows at 375px.
const NAV_LINKS = [
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Common questions', href: '/#faq' },
  { label: 'Contact us', href: '/contact' },
]

const linkClass =
  'inline-flex min-h-11 items-center text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:text-[color:var(--ed-maroon-700)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]'

export function EditorialHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[var(--ed-line)] bg-[var(--ed-paper)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="ed-display inline-flex min-h-11 items-center text-2xl lowercase text-[color:var(--ed-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
        >
          gradsnap
        </Link>

        {/* Desktop: evenly spaced center links. */}
        <nav aria-label="Sections" className="hidden flex-1 items-center justify-center gap-10 md:flex">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-3">
          <Link
            href="/login"
            className="hidden min-h-11 items-center px-3 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:text-[color:var(--ed-maroon-700)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)] sm:inline-flex"
          >
            Log in
          </Link>
          <SignupCta
            href="/register?role=client"
            role="client"
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--ed-orange)] px-5 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:bg-[var(--ed-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-ink)]"
          >
            Get started
          </SignupCta>
          <button
            type="button"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex size-11 items-center justify-center text-[color:var(--ed-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)] md:hidden"
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {/* Mobile dropdown with the three links + Log in. */}
      {open ? (
        <nav
          aria-label="Sections"
          className="flex flex-col border-t border-[var(--ed-line)] bg-[var(--ed-paper)] px-4 py-2 md:hidden"
        >
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <Link href="/login" className={linkClass} onClick={() => setOpen(false)}>
            Log in
          </Link>
        </nav>
      ) : null}
    </header>
  )
}
