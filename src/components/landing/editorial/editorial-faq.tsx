import { Plus } from 'lucide-react'
import { SignupCta } from './signup-cta'

type Item = { q: string; a: React.ReactNode }

// Cancellation copy avoids linking a Terms page (none exists yet). The
// photographer "join" link keeps the existing signup_started event.
const ITEMS: Item[] = [
  { q: 'Is GradSnap free?', a: 'Yes, during our launch pilot. You pay your photographer directly.' },
  {
    q: 'Do I need an account?',
    a: 'You can browse photographers and availability without one. You create an account when you book.',
  },
  { q: 'Can I message my photographer?', a: 'Yes. Chat opens as soon as your booking is confirmed.' },
  {
    q: 'What if I need to cancel or reschedule?',
    a: "Message your photographer as soon as possible. We'll publish a full cancellation policy before payments go live.",
  },
  {
    q: 'Is GradSnap part of Virginia Tech?',
    a: 'No. GradSnap is an independent service and is not affiliated with or endorsed by Virginia Tech.',
  },
  {
    q: "I'm a photographer. How do I join?",
    a: (
      <>
        Create a photographer account and set up your availability.{' '}
        <SignupCta
          href="/register?role=photographer"
          role="photographer"
          className="font-bold text-[color:var(--ed-ink)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
        >
          Join as a photographer
        </SignupCta>
        .
      </>
    ),
  },
]

export function EditorialFaq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-[var(--ed-paper)] py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2
          className="ed-display text-[color:var(--ed-ink)]"
          style={{ fontSize: 'clamp(2.25rem, 6vw, 4rem)' }}
        >
          Common questions
        </h2>
        <div className="mt-10 border-b border-[var(--ed-line)]">
          {ITEMS.map((item) => (
            <details key={item.q} className="group border-t border-[var(--ed-line)]">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-bold tracking-[-0.02em] text-[color:var(--ed-ink)] [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]">
                <span>{item.q}</span>
                <Plus
                  className="size-5 shrink-0 text-[color:var(--ed-maroon-700)] transition-transform duration-500 group-open:rotate-45"
                  aria-hidden
                />
              </summary>
              <div className="pb-6 text-base leading-relaxed text-[color:var(--ed-ink-2)]">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
