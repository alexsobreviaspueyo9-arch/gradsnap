import { EditorialFindForm } from './editorial-find-form'
import { PILOT_NOTE } from '@/components/brand/pilot-note'

const TITLE = 'GradSnap'

// Hero: oversized headline with a per-character rise (pure CSS — the resting
// state is visible, so it shows with JS off and under reduced motion). The
// h1 carries the accessible name; the animated spans are aria-hidden.
export function EditorialHero({ showPilot }: { showPilot: boolean }) {
  return (
    <section className="flex min-h-[80vh] flex-col justify-center px-4 pt-24 pb-16 sm:px-6">
      <div className="mx-auto w-full max-w-7xl">
        <h1
          aria-label={TITLE}
          className="ed-display text-[color:var(--ed-ink)]"
          style={{ fontSize: 'clamp(3rem, 12vw, 10rem)' }}
        >
          {TITLE.split('').map((ch, i) => (
            <span key={i} aria-hidden className="ed-char">
              <span style={{ '--i': i } as React.CSSProperties}>{ch}</span>
            </span>
          ))}
        </h1>
        <p className="mt-6 max-w-2xl text-2xl leading-snug text-[color:var(--ed-ink-2)]">
          Book a real photographer for your graduation day at Virginia Tech.
        </p>
        <EditorialFindForm />
        {showPilot ? (
          <p className="mt-4 text-sm text-[color:var(--ed-ink-2)]">{PILOT_NOTE}</p>
        ) : null}
      </div>
    </section>
  )
}
