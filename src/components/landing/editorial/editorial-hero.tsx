const TITLE = 'GradSnap'

// Hero: just the name, centered and compact so the marquee shows in the first
// viewport. Per-character rise is pure CSS (resting state visible, so it shows
// with JS off); the h1 carries the accessible name, the spans are aria-hidden.
export function EditorialHero() {
  return (
    <section className="flex flex-col items-center px-4 pt-24 pb-10 text-center sm:px-6">
      <h1
        aria-label={TITLE}
        className="ed-display text-[color:var(--ed-ink)]"
        style={{ fontSize: 'clamp(3rem, 12vw, 9rem)' }}
      >
        {TITLE.split('').map((ch, i) => (
          <span key={i} aria-hidden className="ed-char">
            <span style={{ '--i': i } as React.CSSProperties}>{ch}</span>
          </span>
        ))}
      </h1>
    </section>
  )
}
