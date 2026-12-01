import Link from 'next/link'
import { Check, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SetupProgress } from '@/lib/photographer-setup'

// Shown on Home only while setup is incomplete (renders nothing at 100%).
export function SetupCard({ progress }: { progress: SetupProgress }) {
  if (progress.complete) return null
  const { steps, percent, firstPending } = progress

  return (
    <section className="rounded-3xl border border-[color:var(--dash-accent)]/10 bg-card p-6 sm:p-8">
      <h2 className="text-2xl font-bold tracking-[-0.05em]">Profile {percent}% complete</h2>
      {firstPending ? (
        <p className="mt-2 text-sm text-foreground">
          Next up: <span className="font-semibold">{firstPending.label}</span>
        </p>
      ) : null}
      <p className="mt-1 text-sm text-muted-foreground">
        Clients can&apos;t book you until every step is done.
      </p>

      <span
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Profile setup progress"
        className="mt-5 block h-2.5 w-full overflow-hidden rounded-full bg-[color:var(--dash-accent)]/10"
      >
        <span
          className="block h-full rounded-full bg-[var(--dash-orange)]"
          style={{ width: `${percent}%` }}
        />
      </span>

      <ul className="mt-6 grid gap-2 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.key}>
            <Link
              href={step.href}
              aria-label={`${step.label}, ${step.done ? 'done' : 'to do'}`}
              className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[color:var(--dash-accent)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]"
            >
              {step.done ? (
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--dash-orange)]"
                >
                  <Check className="size-3.5 text-[color:var(--dash-ink)]" strokeWidth={3} />
                </span>
              ) : (
                <span
                  aria-hidden
                  className="size-6 shrink-0 rounded-full ring-2 ring-[color:var(--dash-accent)]/30"
                />
              )}
              <span className={cn('min-w-0 flex-1 text-sm', step.done && 'text-muted-foreground')}>
                {step.label}
                {step.recommended ? (
                  <span className="ml-2 align-middle text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                    Recommended
                  </span>
                ) : null}
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>

      {firstPending ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            href={firstPending.href}
            className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-[var(--dash-orange)] px-5 text-sm font-bold text-[color:var(--dash-ink)] transition-colors hover:bg-[var(--dash-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]"
          >
            Continue setup
          </Link>
          <span className="text-sm text-muted-foreground">
            Takes about 10 minutes. Your progress is saved.
          </span>
        </div>
      ) : null}
    </section>
  )
}
