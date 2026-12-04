'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { syncPlan } from '@/lib/plan/sync'

type Result = { error: string | null }
const KEY_RE = /^([0-9a-f]{40}|week-\d{1,3}-monday)$/

async function adminUser() {
  await requireAdmin()
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('Not signed in.')
  return data.user
}

// Any admin may toggle any task; the doc is never written.
export async function toggleTaskDone(key: string, done: boolean): Promise<Result> {
  const user = await adminUser()
  if (!KEY_RE.test(key) || typeof done !== 'boolean') return { error: 'Invalid task.' }
  const { error } = await createServiceClient()
    .from('plan_tasks')
    .update({ done, done_by: done ? (user.email ?? user.id) : null, done_at: done ? new Date().toISOString() : null })
    .eq('key', key)
  if (error) return { error: "Couldn't save. Try again." }
  revalidatePath('/admin')
  return { error: null }
}

export async function syncPlanNow(): Promise<Result> {
  await requireAdmin()
  const out = await syncPlan()
  revalidatePath('/admin')
  return { error: out.ok ? null : out.error }
}

export async function dismissNewTasks(): Promise<Result> {
  const user = await adminUser()
  const { error } = await createServiceClient()
    .from('plan_seen')
    .upsert({ user_id: user.id, last_seen_at: new Date().toISOString() })
  if (error) return { error: "Couldn't dismiss. Try again." }
  revalidatePath('/admin')
  return { error: null }
}
