import { createServiceClient } from '@/lib/supabase/service'
import { fetchDocMarkdown, fetchDocModifiedTime } from './google-doc'
import { runSync, type PlanIO, type SyncOutcome } from './sync-core'

type Service = ReturnType<typeof createServiceClient>

async function must(query: PromiseLike<{ error: { message: string } | null }>): Promise<void> {
  const { error } = await query
  if (error) throw new Error(`Database write failed: ${error.message}`)
}

function supabaseIO(service: Service): PlanIO {
  return {
    startYear() {
      const year = Number(process.env.PLAN_START_YEAR)
      if (!Number.isInteger(year) || year < 2000) throw new Error('PLAN_START_YEAR is not set or invalid.')
      return year
    },
    async readState() {
      const [sync, tasks] = await Promise.all([
        service.from('plan_sync').select('doc_modified_time').eq('id', 1).maybeSingle(),
        service.from('plan_tasks').select('key, status'),
      ])
      if (sync.error || tasks.error) throw new Error('Could not read the plan tables. Is the migration applied?')
      return { docModifiedTime: sync.data?.doc_modified_time ?? null, tasks: tasks.data ?? [] }
    },
    fetchModifiedTime: fetchDocModifiedTime,
    fetchMarkdown: fetchDocMarkdown,
    async apply(parsed, w, now) {
      await must(service.from('plan_weeks').upsert(parsed.weeks))
      if (parsed.gates.length) await must(service.from('plan_gates').upsert(parsed.gates))
      if (w.fresh.length) await must(service.from('plan_tasks').upsert(w.fresh, { onConflict: 'key', ignoreDuplicates: true }))
      if (w.kept.length) await must(service.from('plan_tasks').upsert(w.kept, { onConflict: 'key' }))
      if (w.removed.length) await must(service.from('plan_tasks').update({ status: 'removed', updated_at: now }).in('key', w.removed))
    },
    async markSynced(docModifiedTime, now) {
      await must(service.from('plan_sync').upsert({ id: 1, last_synced_at: now, doc_modified_time: docModifiedTime, error: null }))
    },
    async recordError(message) {
      await must(service.from('plan_sync').upsert({ id: 1, error: message }))
    },
  }
}

// The one entry point for every trigger (Sync now, lazy page load, cron).
// Read-only towards Google: nothing here writes to the doc.
export function syncPlan(): Promise<SyncOutcome> {
  return runSync(supabaseIO(createServiceClient()))
}
