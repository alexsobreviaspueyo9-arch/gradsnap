import { FUNNEL_LABELS } from '@/lib/recruiting/funnel'
import type { Metrics, TargetProgress } from '@/lib/recruiting/metrics'
import type { RecruitingReportBody } from '@/types/database'

function TargetRow({ label, actual, targets }: { label: string; actual: number; targets: TargetProgress[] }) {
  return (
    <div>
      <p className="text-sm font-medium">
        {label}: <span className="tabular-nums">{actual}</span>
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {targets.map((t) => (
          <li key={t.by} className={t.met ? 'text-foreground' : undefined}>
            {t.met ? '✓' : '○'} {t.count} by {t.by}
          </li>
        ))}
      </ul>
    </div>
  )
}

function pct(n: number, total: number): string {
  return total ? `${Math.round((n / total) * 100)}%` : '—'
}

export function MetricsDashboard({ metrics, report }: { metrics: Metrics; report: RecruitingReportBody | null }) {
  const best = metrics.variants.reduce((a, b) => (b.sent > 0 && b.rate > a.rate ? b : a), metrics.variants[0])

  return (
    <section aria-labelledby="metrics-heading" className="mb-8 space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 id="metrics-heading" className="text-lg font-medium">
        Recruiting metrics
      </h2>

      <div className="grid gap-5 sm:grid-cols-2">
        <TargetRow label="Contacted" actual={metrics.contacted.actual} targets={metrics.contacted.targets} />
        <TargetRow label="Accounts" actual={metrics.accounts.actual} targets={metrics.accounts.targets} />
      </div>

      <div>
        <p className="text-sm font-medium">Funnel</p>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {metrics.funnel.map((f) => (
            <li key={f.stage}>
              {FUNNEL_LABELS[f.stage]} <span className="tabular-nums text-foreground">{f.count}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium">By source (→ accounts)</p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {metrics.bySource.map((s) => (
              <li key={s.label}>
                {s.label}: {s.total} leads, {s.accounts} accounts ({pct(s.accounts, s.total)})
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-medium">By score band (→ accounts)</p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {metrics.byScoreBand.map((b) => (
              <li key={b.label}>
                {b.label}: {b.total} leads, {b.accounts} accounts ({pct(b.accounts, b.total)})
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium">Variant reply rate</p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {metrics.variants.map((v) => (
              <li key={v.variant}>
                {v.variant}: {v.replied}/{v.sent} ({pct(v.replied, v.sent)})
                {best && best.sent > 0 && v.variant === best.variant ? ' — best' : ''}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-medium">Top objections</p>
          {metrics.topObjections.length === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">None logged yet.</p>
          ) : (
            <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              {metrics.topObjections.slice(0, 5).map((o) => (
                <li key={o.tag}>
                  {o.tag}: {o.count}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {report && report.nextUp.length > 0 && (
        <div>
          <p className="text-sm font-medium">Who to contact next (latest weekly report)</p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {report.nextUp.map((n) => (
              <li key={n.id}>
                {n.nombre} {n.score != null ? `(${n.score})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
