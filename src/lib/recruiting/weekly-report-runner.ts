// Weekly report (section 5). Server-only. Generated lazily: the admin page asks
// for the latest report, and if none exists for the current week it builds one
// from the computed metrics, stores it, and (optionally) emails the admin. No
// Vercel cron slot needed — the first admin visit each week materializes it.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, RecruitingReportBody } from '@/types/database'
import type { Metrics } from '@/lib/recruiting/metrics'
import { sendEmail } from '@/lib/resend'

type Service = SupabaseClient<Database>

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const todayStr = (): string => new Date().toISOString().slice(0, 10)

export function buildReportBody(metrics: Metrics, nextUp: RecruitingReportBody['nextUp']): RecruitingReportBody {
  const best = metrics.variants.filter((v) => v.sent > 0).sort((a, b) => b.rate - a.rate)[0]
  return {
    bestSources: [...metrics.bySource].sort((a, b) => b.accounts - a.accounts).map((s) => ({ label: s.label, accounts: s.accounts, total: s.total })),
    bestVariant: best ? best.variant : null,
    topObjections: metrics.topObjections.slice(0, 5),
    contacted: metrics.contacted.actual,
    accounts: metrics.accounts.actual,
    nextUp,
  }
}

async function emailAdmin(body: RecruitingReportBody): Promise<void> {
  const admin = (process.env.ADMIN_EMAILS || '').split(',')[0]?.trim()
  if (!admin || !process.env.RESEND_API_KEY) return
  const lines = [
    `Contacted: ${body.contacted} · Accounts: ${body.accounts}`,
    `Best variant: ${body.bestVariant ?? 'n/a'}`,
    `Best source: ${body.bestSources[0]?.label ?? 'n/a'}`,
    `Top objection: ${body.topObjections[0]?.tag ?? 'none'}`,
    `Next up: ${body.nextUp.map((n) => n.nombre).join(', ') || 'none'}`,
  ]
  await sendEmail({
    to: admin,
    subject: 'GradSnap recruiting — weekly report',
    html: `<pre style="font:14px/1.6 system-ui">${lines.join('\n')}</pre>`,
    text: lines.join('\n'),
  })
}

// Returns the current week's report, creating it if missing.
export async function ensureWeeklyReport(
  supabase: Service,
  metrics: Metrics,
  nextUp: RecruitingReportBody['nextUp']
): Promise<RecruitingReportBody | null> {
  const { data: latest } = await supabase
    .from('recruiting_reports')
    .select('period_start, body')
    .order('period_start', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (latest && Date.now() - new Date(latest.period_start).getTime() < WEEK_MS) {
    return latest.body
  }

  const body = buildReportBody(metrics, nextUp)
  const period = todayStr()
  const { error } = await supabase.from('recruiting_reports').insert({ period_start: period, period_end: period, body })
  // 23505 = another request created this week's report first; just use what we built.
  if (error && error.code !== '23505') {
    console.error('Storing weekly report failed:', error)
    return latest?.body ?? body
  }
  if (!error) await emailAdmin(body) // only the request that created it emails
  return body
}
