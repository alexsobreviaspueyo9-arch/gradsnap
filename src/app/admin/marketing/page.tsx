import Link from 'next/link'
import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/dashboard/page-header'
import { MarketingBoard } from '@/components/admin/marketing-board'
import { MarketingFormulas } from '@/components/admin/marketing-formulas'
import { DmAutomations } from '@/components/admin/dm-automations'
import { isKillSwitchEnv } from '@/lib/marketing/dm'
import { AUDIENCE_BRIEFS } from '@/lib/marketing/audiences'
import { isModelEnabled } from '@/lib/marketing/model'
import { MARKETING_AUDIENCES, type MarketingAudience, type MarketingStatus } from '@/types/database'
import type { MarketingPost, MarketingFormula } from '@/lib/marketing/types'

export const metadata: Metadata = { title: 'Marketing · GradSnap admin' }

const STATUSES: MarketingStatus[] = ['draft', 'approved', 'rejected', 'posted']

export default async function AdminMarketingPage({
  searchParams,
}: {
  searchParams: Promise<{ audience?: string; status?: string; week?: string }>
}) {
  await requireAdmin()

  const { audience: audienceParam, status: statusParam, week: weekParam } = await searchParams
  const audience = (MARKETING_AUDIENCES.find((a) => a === audienceParam) ?? 'seniors') as MarketingAudience
  const status = STATUSES.find((s) => s === statusParam) ?? null
  const weekNum = Number(weekParam)
  const week = Number.isInteger(weekNum) && weekNum >= 1 ? weekNum : null

  const service = createServiceClient()
  let query = service.from('marketing_posts').select('*').eq('audience', audience)
  if (status) query = query.eq('status', status)
  if (week) query = query.eq('week', week)
  const { data: posts, error } = await query.order('week').order('created_at')
  const { data: formulas } = await service.from('marketing_formulas').select('*').order('created_at')
  const { data: weekRows } = await service.from('marketing_posts').select('week').eq('audience', audience)
  const weeks = [...new Set((weekRows ?? []).map((r) => r.week))].sort((a, b) => a - b)

  // Comment-to-DM automation (shown regardless of audience; it is account-wide).
  const { data: dmCampaigns } = await service.from('dm_campaigns').select('*').order('created_at')
  const { data: dmLog } = await service.from('dm_log').select('*').order('created_at', { ascending: false }).limit(50)
  const { data: igAccount } = await service.from('ig_account').select('username, paused').maybeSingle()

  const audienceTabs = MARKETING_AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_BRIEFS[a].label }))
  const statusTabs = [{ value: null, label: 'All' }, ...STATUSES.map((s) => ({ value: s, label: s }))]
  const hrefFor = (next: { audience?: MarketingAudience; status?: MarketingStatus | null; week?: number | null }) => {
    const a = next.audience ?? audience
    const s = next.status !== undefined ? next.status : status
    const w = next.week !== undefined ? next.week : week
    const params = new URLSearchParams({ audience: a })
    if (s) params.set('status', s)
    if (w) params.set('week', String(w))
    return `/admin/marketing?${params.toString()}`
  }

  return (
    <>
      <PageHeader title="Marketing" description="Draft a content calendar per audience. Nothing is ever published or sent." />

      <nav aria-label="Audience" className="gs-scrollbar-none -mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
          {audienceTabs.map((tab) => {
            const isActive = tab.value === audience
            return (
              <li key={tab.value}>
                <Link
                  href={hrefFor({ audience: tab.value, week: null })}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex h-11 shrink-0 items-center rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-colors',
                    isActive ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <nav aria-label="Status filter" className="gs-scrollbar-none -mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
          {statusTabs.map((tab) => {
            const isActive = tab.value === status
            return (
              <li key={tab.label}>
                <Link
                  href={hrefFor({ status: tab.value })}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex h-11 shrink-0 items-center rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-colors',
                    isActive ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {weeks.length > 0 && (
        <nav aria-label="Week filter" className="gs-scrollbar-none -mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
            {[{ value: null, label: 'All weeks' }, ...weeks.map((w) => ({ value: w, label: `Week ${w}` }))].map((tab) => {
              const isActive = tab.value === week
              return (
                <li key={tab.label}>
                  <Link
                    href={hrefFor({ week: tab.value })}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex h-11 shrink-0 items-center rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-colors',
                      isActive ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tab.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      )}

      {error && (
        <p className="mb-6 rounded-[var(--radius-card)] border border-border bg-card p-4 text-sm text-destructive">
          Couldn&apos;t load marketing posts. Check that the migration has been run.
        </p>
      )}

      <MarketingBoard audience={audience} posts={(posts as MarketingPost[]) ?? []} modelEnabled={isModelEnabled()} />
      <MarketingFormulas formulas={(formulas as MarketingFormula[]) ?? []} />
      <DmAutomations
        campaigns={dmCampaigns ?? []}
        log={dmLog ?? []}
        account={igAccount ?? null}
        killSwitchEnv={isKillSwitchEnv()}
      />
    </>
  )
}
