import Link from 'next/link'
import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { SITE_URL } from '@/lib/site'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/dashboard/page-header'
import { MarketingBoard } from '@/components/admin/marketing-board'
import { MarketingFormulas } from '@/components/admin/marketing-formulas'
import { DmAutomations } from '@/components/admin/dm-automations'
import { StrategyView } from '@/components/admin/strategy-view'
import { isKillSwitchEnv } from '@/lib/marketing/dm'
import { isModelEnabled } from '@/lib/marketing/model'
import { MARKET_LIST, isMarketId } from '@/lib/marketing/markets'
import { getStrategy } from '@/lib/marketing/strategy'
import type { MarketId, MarketStatus, MarketingStatus } from '@/types/database'
import type { MarketingPost, MarketingFormula } from '@/lib/marketing/types'

export const metadata: Metadata = { title: 'Marketing · GradSnap admin' }

const STATUSES: MarketingStatus[] = ['draft', 'approved', 'rejected', 'posted']
type View = 'calendar' | 'strategy'

export default async function AdminMarketingPage({
  searchParams,
}: {
  searchParams: Promise<{ market?: string; status?: string; week?: string; view?: string }>
}) {
  await requireAdmin()

  const { market: marketParam, status: statusParam, week: weekParam, view: viewParam } = await searchParams
  const market: MarketId = isMarketId(marketParam) ? marketParam : 'M1'
  const status = STATUSES.find((s) => s === statusParam) ?? null
  const view: View = viewParam === 'strategy' ? 'strategy' : 'calendar'
  const weekNum = Number(weekParam)
  const week = Number.isInteger(weekNum) && weekNum >= 1 ? weekNum : null

  const service = createServiceClient()
  let query = service.from('marketing_posts').select('*').eq('market', market)
  if (status) query = query.eq('status', status)
  if (week) query = query.eq('week', week)
  const { data: posts, error } = await query.order('week').order('created_at')
  const { data: formulas } = await service.from('marketing_formulas').select('*').order('created_at')
  const { data: weekRows } = await service.from('marketing_posts').select('week').eq('market', market)
  const weeks = [...new Set((weekRows ?? []).map((r) => r.week))].sort((a, b) => a - b)
  const { data: marketRow } = await service.from('marketing_markets').select('status').eq('id', market).maybeSingle()
  const marketStatus = (marketRow?.status ?? 'draft') as MarketStatus

  // Comment-to-DM automation (shown regardless of market; it is account-wide).
  const { data: dmCampaigns } = await service.from('dm_campaigns').select('*').order('created_at')
  const { data: dmLog } = await service.from('dm_log').select('*').order('created_at', { ascending: false }).limit(50)
  const { data: igAccount } = await service.from('ig_account').select('username, paused').maybeSingle()

  const statusTabs = [{ value: null, label: 'All' }, ...STATUSES.map((s) => ({ value: s, label: s }))]
  const hrefFor = (next: {
    market?: MarketId
    status?: MarketingStatus | null
    week?: number | null
    view?: View
  }) => {
    const m = next.market ?? market
    const s = next.status !== undefined ? next.status : status
    const w = next.week !== undefined ? next.week : week
    const v = next.view ?? view
    const params = new URLSearchParams({ market: m })
    if (v === 'strategy') params.set('view', 'strategy')
    if (s) params.set('status', s)
    if (w) params.set('week', String(w))
    return `/admin/marketing?${params.toString()}`
  }

  const tabClass = (isActive: boolean) =>
    cn(
      'flex h-11 shrink-0 items-center rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-colors',
      isActive ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'
    )

  return (
    <>
      <PageHeader title="Marketing" description="Draft a content calendar per market. Nothing is ever published or sent." />

      <nav aria-label="Market" className="gs-scrollbar-none -mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
          {MARKET_LIST.map((m) => (
            <li key={m.id}>
              <Link
                href={hrefFor({ market: m.id, week: null })}
                aria-current={m.id === market ? 'page' : undefined}
                className={tabClass(m.id === market)}
              >
                {m.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="View" className="gs-scrollbar-none -mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
          {(['calendar', 'strategy'] as View[]).map((v) => (
            <li key={v}>
              <Link href={hrefFor({ view: v })} aria-current={v === view ? 'page' : undefined} className={tabClass(v === view)}>
                {v === 'calendar' ? 'Calendar' : 'Strategy'}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {view === 'strategy' ? (
        <StrategyView
          strategy={getStrategy(market)}
          status={marketStatus}
          waitlistUrl={`${SITE_URL}/waitlist?market=${market}`}
        />
      ) : (
        <>
          <nav aria-label="Status filter" className="gs-scrollbar-none -mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
              {statusTabs.map((tab) => (
                <li key={tab.label}>
                  <Link href={hrefFor({ status: tab.value })} aria-current={tab.value === status ? 'page' : undefined} className={tabClass(tab.value === status)}>
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {weeks.length > 0 && (
            <nav aria-label="Week filter" className="gs-scrollbar-none -mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
                {[{ value: null, label: 'All weeks' }, ...weeks.map((w) => ({ value: w, label: `Week ${w}` }))].map((tab) => (
                  <li key={tab.label}>
                    <Link href={hrefFor({ week: tab.value })} aria-current={tab.value === week ? 'page' : undefined} className={tabClass(tab.value === week)}>
                      {tab.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {error && (
            <p className="mb-6 rounded-[var(--radius-card)] border border-border bg-card p-4 text-sm text-destructive">
              Couldn&apos;t load marketing posts. Check that the migration has been run.
            </p>
          )}

          <MarketingBoard market={market} posts={(posts as MarketingPost[]) ?? []} modelEnabled={isModelEnabled()} />
          <MarketingFormulas formulas={(formulas as MarketingFormula[]) ?? []} />
          <DmAutomations
            campaigns={dmCampaigns ?? []}
            log={dmLog ?? []}
            account={igAccount ?? null}
            killSwitchEnv={isKillSwitchEnv()}
          />
        </>
      )}
    </>
  )
}
