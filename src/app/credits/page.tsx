import type { Metadata } from 'next'
import Link from 'next/link'
import { PLACEHOLDER_PHOTOS } from '@/lib/placeholder-photos'
import { SiteFooter } from '@/components/brand/site-footer'

export const metadata: Metadata = {
  title: 'Photo credits — GradSnap',
  description: 'Openly licensed example photographs used on GradSnap, with author and source.',
}

const PHOTOS = Object.values(PLACEHOLDER_PHOTOS)

export default function CreditsPage() {
  return (
    <div className="gs-editorial flex min-h-screen flex-col bg-[var(--ed-paper)] text-[color:var(--ed-ink)]">
      <header className="border-b border-[var(--ed-line)]">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link
            href="/"
            className="ed-display inline-flex min-h-11 items-center text-2xl lowercase text-[color:var(--ed-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
          >
            gradsnap
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
        <h1 className="ed-display text-[color:var(--ed-ink)]" style={{ fontSize: 'clamp(2.5rem, 7vw, 4.5rem)' }}>
          Photo credits
        </h1>
        <p className="mt-6 max-w-xl text-[color:var(--ed-ink-2)]">
          The example photographs on GradSnap are openly licensed files from Wikimedia Commons,
          shown as stand-ins until our photographers&apos; own work appears. Each license was
          checked on the file&apos;s page.
        </p>

        <ul className="mt-10 border-t border-[var(--ed-line)]">
          {PHOTOS.map((photo) => (
            <li key={photo.page} className="border-b border-[var(--ed-line)] py-6">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={photo.page}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-bold text-[color:var(--ed-ink)] underline underline-offset-4 transition-colors duration-500 hover:text-[color:var(--ed-maroon-700)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
                >
                  {photo.author}
                </a>
                <span className="ed-meta rounded-full border border-[var(--ed-line)] px-3 py-1 text-[color:var(--ed-ink-2)]">
                  {photo.license}
                </span>
              </div>
              <p className="mt-2 text-[color:var(--ed-ink-2)]">{photo.alt}</p>
            </li>
          ))}
        </ul>
      </main>

      <SiteFooter />
    </div>
  )
}
