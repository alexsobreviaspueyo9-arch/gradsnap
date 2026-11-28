'use client'

import { trackEvent } from '@/lib/posthog'
import { GRAD_PARAM } from '@/lib/grad-date'

// Plain GET form (works without JS): /photographers?grad=YYYY-MM-DD, or no
// param when the optional date is left empty. Same behaviour and analytics
// event as the original hero form; editorial styling only.
export function EditorialFindForm() {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const input = e.currentTarget.elements.namedItem(GRAD_PARAM) as HTMLInputElement | null
    const hasGradDate = !!input?.value
    if (input && !hasGradDate) input.disabled = true
    trackEvent('find_photographers_clicked', { has_grad_date: hasGradDate })
  }

  return (
    <form action="/photographers" method="get" onSubmit={handleSubmit} className="mt-8 w-full max-w-lg">
      <label htmlFor="ed-grad" className="ed-meta block text-[color:var(--ed-ink-2)]">
        When is your graduation?
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          id="ed-grad"
          name={GRAD_PARAM}
          type="date"
          autoComplete="off"
          aria-describedby="ed-grad-hint"
          className="h-12 w-full rounded-xl border border-[var(--ed-line)] bg-white px-4 text-base text-[color:var(--ed-ink)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
        />
        <button
          type="submit"
          className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-[var(--ed-orange)] px-6 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:bg-[var(--ed-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-ink)]"
        >
          Find photographers
        </button>
      </div>
      <p id="ed-grad-hint" className="mt-2 text-sm text-[color:var(--ed-ink-2)]">
        Optional. We&apos;ll highlight it on the calendar.
      </p>
    </form>
  )
}
