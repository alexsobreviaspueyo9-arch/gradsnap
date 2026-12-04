'use client'

import { useId, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { SignupCta } from '@/components/landing/editorial/signup-cta'

type Item = { n: string; title: string; body: React.ReactNode }

const ITEMS: Item[] = [
  {
    n: '01',
    title: 'Our values',
    body: 'Clear before you book: you see who is free and what it costs before you pay. Photographers show up, and if plans change, you are protected. Every photographer gets a fair shot at being seen.',
  },
  {
    n: '02',
    title: 'Local impact',
    body: 'We only work with photographers from the area. Most of what you pay goes straight to them after your session, so graduation season helps independent creatives in our own community.',
  },
  {
    n: '03',
    title: 'Community',
    body: (
      <>
        We are building this with students and photographers, not just for them. Are you a photographer
        in the area?{' '}
        <SignupCta
          href="/register?role=photographer"
          role="photographer"
          className="font-bold text-[color:var(--ed-ink)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
        >
          Join GradSnap
        </SignupCta>
        .
      </>
    ),
  },
]

// One panel open at a time; the first starts open.
export function ValuesAccordion() {
  const [open, setOpen] = useState<number | null>(0)
  const baseId = useId()

  return (
    <div className="border-b border-[var(--ed-ink)]">
      {ITEMS.map((item, i) => {
        const isOpen = open === i
        const btnId = `${baseId}-b${i}`
        const panelId = `${baseId}-p${i}`
        const Icon = isOpen ? Minus : Plus
        return (
          <div key={item.n} className="border-t border-[var(--ed-ink)]">
            <h3>
              <button
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="grid min-h-11 w-full grid-cols-[3rem_1fr_auto] items-center gap-2 py-6 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)] sm:grid-cols-[4rem_1fr_auto]"
              >
                <span className="ed-meta text-[color:var(--ed-maroon-700)]">{item.n}</span>
                <span className="text-xl font-bold text-[color:var(--ed-ink)] sm:text-2xl">{item.title}</span>
                <Icon className="size-6 text-[color:var(--ed-ink)]" aria-hidden />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              hidden={!isOpen}
              className="pb-8 pl-[3.5rem] pr-8 sm:pl-[4.5rem]"
            >
              <p className="max-w-2xl text-base leading-relaxed text-[color:var(--ed-ink-2)] sm:text-lg">
                {item.body}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
