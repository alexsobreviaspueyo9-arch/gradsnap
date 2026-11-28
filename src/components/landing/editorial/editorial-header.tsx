import Link from 'next/link'
import { SignupCta } from './signup-cta'

// Fixed header on the editorial landing: lowercase wordmark + Log in + an
// orange "Get started" pill. Routes unchanged. 44px targets, visible focus.
export function EditorialHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[var(--ed-line)] bg-[var(--ed-paper)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="ed-display inline-flex min-h-11 items-center text-2xl lowercase text-[color:var(--ed-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
        >
          gradsnap
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-3">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center px-3 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:text-[color:var(--ed-maroon-700)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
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
        </nav>
      </div>
    </header>
  )
}
