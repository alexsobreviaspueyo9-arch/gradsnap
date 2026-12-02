import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { loadAdminSessions } from '@/lib/admin-sessions'
import { AdminSessionsTable } from '@/components/admin/admin-sessions-table'

export const metadata: Metadata = { title: 'Sessions booked · GradSnap admin' }

export default async function AdminSessionsPage() {
  await requireAdmin()
  const { rows, summary } = await loadAdminSessions(createServiceClient())
  return (
    <AdminSessionsTable
      rows={rows}
      summary={summary}
      paymentsEnabled={process.env.PAYMENTS_ENABLED === 'true'}
    />
  )
}
