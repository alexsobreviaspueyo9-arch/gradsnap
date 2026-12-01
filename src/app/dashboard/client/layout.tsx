import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { enforceMfa } from '@/lib/mfa'

export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await enforceMfa()
  return <DashboardShell role="client">{children}</DashboardShell>
}
