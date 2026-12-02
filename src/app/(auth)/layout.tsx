import { Wordmark } from '@/components/brand/wordmark'
import { CalendarPreview } from '@/components/landing/calendar-preview'

// Split screen: a light form column on the left, a maroon product panel on the
// right (wide screens) with the "Pick a day…" line + the calendar preview.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="gs-force-light flex min-w-0 flex-col bg-white px-4 py-6 sm:px-8">
        <header>
          <Wordmark />
        </header>
        <main id="main" className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>

      <aside
        aria-label="About GradSnap"
        className="gs-editorial hidden bg-[var(--ed-maroon-900)] text-[color:var(--ed-on-dark)] lg:flex lg:flex-col lg:justify-center lg:px-16 xl:px-24"
      >
        <p
          className="ed-display max-w-[16ch] text-[color:var(--ed-on-dark)]"
          style={{ fontSize: 'clamp(2.25rem, 3.4vw, 3.5rem)' }}
        >
          Pick a day in Blacksburg and book your <span className="gs-grad-text">graduation</span> photographer
        </p>
        <CalendarPreview className="gs-force-light mt-12 w-full max-w-[400px]" />
      </aside>
    </div>
  )
}
