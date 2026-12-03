import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { PageHeader } from '@/components/dashboard/page-header'

export const metadata: Metadata = { title: 'Marketing · GradSnap admin' }

export default async function AdminMarketingPage() {
  await requireAdmin()

  return (
    <>
      <PageHeader title="Marketing" description="Draft a content calendar per audience. Nothing is ever published or sent." />
      <p className="rounded-[var(--radius-card)] border border-border bg-card p-10 text-center text-sm text-muted-foreground">
        Marketing agent coming online.
      </p>
    </>
  )
}
