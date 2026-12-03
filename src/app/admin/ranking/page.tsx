import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { DEFAULT_WEIGHTS } from '@/lib/ranking/score'
import { RankingAdmin, type PhotographerRow } from '@/components/admin/ranking-admin'

export const metadata: Metadata = { title: 'Ranking — Admin' }

export default async function RankingPage() {
  await requireAdmin()
  const service = createServiceClient()

  const [{ data: config }, { data: photographers }] = await Promise.all([
    service.from('ranking_config').select('weights, version').order('version', { ascending: false }).limit(1).maybeSingle(),
    service
      .from('photographer_profiles')
      .select('id, display_name, admin_override')
      .not('display_name', 'is', null)
      .order('display_name', { ascending: true }),
  ])

  const rows: PhotographerRow[] = (photographers ?? []).map((p) => ({
    id: p.id,
    name: p.display_name ?? 'Photographer',
    boost: p.admin_override?.boost ?? 0,
    pin: Boolean(p.admin_override?.pin),
    hidden: Boolean(p.admin_override?.hidden),
  }))

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-3xl font-bold tracking-[-0.03em]">Ranking</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Weights steer the order clients see. Saving publishes a new version{config ? ` (current: v${config.version})` : ''}.
      </p>
      <RankingAdmin weights={config?.weights ?? DEFAULT_WEIGHTS} photographers={rows} />
    </div>
  )
}
