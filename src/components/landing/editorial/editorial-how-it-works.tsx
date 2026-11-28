import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { SignupCta } from './signup-cta'

type Row = {
  n: string
  title: string
  line: string
  tags: string[]
  href: string
  kind: 'link' | 'signup' | 'anchor'
}

// Links point at the real routes. The live calendar and the photographer list
// are the same /photographers page. Row 03 goes to client registration and
// keeps the existing `signup_started` event.
const ROWS: Row[] = [
  {
    n: '01',
    title: 'Pick your date',
    line: 'Open the live calendar and browse the days and times that work for you.',
    tags: ['Live availability', 'No account needed'],
    href: '/photographers',
    kind: 'link',
  },
  {
    n: '02',
    title: 'Choose your photographer',
    line: 'Compare photographers and packages near campus.',
    tags: ['Real portfolios', 'Near campus'],
    href: '/photographers',
    kind: 'link',
  },
  {
    n: '03',
    title: 'Book your slot',
    line: 'Reserve in minutes. Chat opens once your booking is confirmed.',
    tags: ['Free during pilot', 'Pay your photographer directly'],
    href: '/register?role=client&next=/photographers',
    kind: 'signup',
  },
  {
    n: '04',
    title: 'Get your photos',
    line: 'Show up on the day. Your photographer delivers your photos.',
    tags: [],
    href: '#faq',
    kind: 'anchor',
  },
]

const ROW_CLASS =
  'ed-row grid grid-cols-[auto_1fr_auto] items-start gap-4 border-t border-[var(--ed-line-dark)] px-4 py-8 sm:gap-8 sm:px-6 sm:py-10'

function RowInner({ row }: { row: Row }) {
  return (
    <>
      <span className="ed-meta pt-2 text-[color:var(--ed-orange)]">{row.n}</span>
      <span className="min-w-0">
        <span
          className="ed-row-title ed-display block text-[color:var(--ed-on-dark)]"
          style={{ fontSize: 'clamp(1.75rem, 5vw, 4rem)' }}
        >
          {row.title}
        </span>
        <span className="mt-3 block max-w-xl text-base text-[color:var(--ed-on-dark-2)] sm:text-lg">
          {row.line}
        </span>
        {row.tags.length > 0 ? (
          <span className="mt-4 flex flex-wrap gap-2">
            {row.tags.map((tag) => (
              <span
                key={tag}
                className="ed-meta rounded-full border border-[var(--ed-line-dark)] px-3 py-1 text-[color:var(--ed-on-dark-2)]"
              >
                {tag}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      <ArrowUpRight className="ed-row-arrow mt-2 size-7 shrink-0 text-[color:var(--ed-orange)]" aria-hidden />
    </>
  )
}

export function EditorialHowItWorks() {
  return (
    <section className="bg-[var(--ed-maroon-900)] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl">
        <h2
          className="ed-display px-4 text-[color:var(--ed-on-dark)] sm:px-6"
          style={{ fontSize: 'clamp(2.5rem, 7vw, 5rem)' }}
        >
          How it works
        </h2>
        <div className="mt-10 border-b border-[var(--ed-line-dark)]">
          {ROWS.map((row) =>
            row.kind === 'signup' ? (
              <SignupCta key={row.n} href={row.href} role="client" className={ROW_CLASS}>
                <RowInner row={row} />
              </SignupCta>
            ) : row.kind === 'anchor' ? (
              <a key={row.n} href={row.href} className={ROW_CLASS}>
                <RowInner row={row} />
              </a>
            ) : (
              <Link key={row.n} href={row.href} className={ROW_CLASS}>
                <RowInner row={row} />
              </Link>
            ),
          )}
        </div>
      </div>
    </section>
  )
}
