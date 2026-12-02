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
        className="hidden bg-[var(--ed-maroon-900)] text-white lg:flex lg:flex-col lg:justify-center lg:px-16 xl:px-24"
      >
        <p className="max-w-[16ch] font-display text-5xl leading-[1.08] font-normal text-white">
          Pick a day in Blacksburg and book your <span className="gs-grad-text">graduation</span> photographer
        </p>
        <CalendarPreview className="mt-12 w-full max-w-[400px]" />
      </aside>
    </div>
  )
}
