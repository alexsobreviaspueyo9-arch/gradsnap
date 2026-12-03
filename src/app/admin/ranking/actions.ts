'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { DEFAULT_WEIGHTS, type AdminOverride, type RankWeights } from '@/lib/ranking/score'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
type Result = { error: string | null }

const WEIGHT_KEYS = ['fairness', 'rating', 'responseRate', 'reliability'] as const

function cleanWeights(input: Partial<Record<keyof RankWeights, unknown>>): RankWeights | null {
  const out = {} as RankWeights
  for (const key of WEIGHT_KEYS) {
    const n = Number(input[key])
    if (!Number.isFinite(n) || n < 0 || n > 100) return null
    out[key] = n
  }
  return out
}

async function nextVersion(service: ReturnType<typeof createServiceClient>): Promise<number> {
  const { data } = await service.from('ranking_config').select('version').order('version', { ascending: false }).limit(1).maybeSingle()
  return (data?.version ?? 0) + 1
}

// Save new weights as a new version (reads always use the highest version).
export async function saveWeights(weights: Partial<Record<keyof RankWeights, unknown>>): Promise<Result> {
  await requireAdmin()
  const clean = cleanWeights(weights)
  if (!clean) return { error: 'Each weight must be a number between 0 and 100.' }

  const service = createServiceClient()
  const { error } = await service.from('ranking_config').insert({ weights: clean, version: await nextVersion(service) })
  if (error) return { error: "Couldn't save the weights. Try again." }
  revalidatePath('/admin/ranking')
  return { error: null }
}

// Revert = re-publish the previous version's weights as a new version (undo the
// last Save); falls back to the built-in defaults when there's no earlier one.
export async function revertWeights(): Promise<Result> {
  await requireAdmin()
  const service = createServiceClient()
  const { data } = await service.from('ranking_config').select('weights, version').order('version', { ascending: false }).limit(2)
  const previous = data?.[1]?.weights ?? DEFAULT_WEIGHTS
  const { error } = await service.from('ranking_config').insert({ weights: previous, version: await nextVersion(service) })
  if (error) return { error: "Couldn't revert. Try again." }
  revalidatePath('/admin/ranking')
  return { error: null }
}

// Per-photographer boost/pin/hide. Service role bypasses the admin-only guard.
export async function setPhotographerOverride(photographerId: string, override: AdminOverride): Promise<Result> {
  await requireAdmin()
  if (!UUID_RE.test(photographerId)) return { error: 'Invalid photographer.' }

  const boost = Number(override.boost ?? 0)
  if (!Number.isFinite(boost) || boost < -5 || boost > 5) return { error: 'Boost must be between -5 and 5.' }
  const clean: AdminOverride = { boost, pin: Boolean(override.pin), hidden: Boolean(override.hidden) }

  const service = createServiceClient()
  const { error } = await service.from('photographer_profiles').update({ admin_override: clean }).eq('id', photographerId)
  if (error) return { error: "Couldn't save. Try again." }
  revalidatePath('/admin/ranking')
  return { error: null }
}
