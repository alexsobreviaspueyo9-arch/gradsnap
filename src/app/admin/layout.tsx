import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin'
import { AccountSidebar } from '@/components/photographer/account-sidebar'
import { Wordmark } from '@/components/brand/wordmark'
import { SiteFooterCompact } from '@/components/brand/site-footer-compact'

export const metadata: Metadata = {
  title: 'GradSnap admin',
  robots: { index: false, follow: false },
}

// Every /admin page also calls requireAdmin() itself: a layout alone doesn't
// re-run on every client-side navigation.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return (
    <div className="dash-theme flex min-h-[100dvh] flex-col bg-background">
      <header className="border-b border-border">
        <div className="flex h-16 w-full items-center px-6">
          <Wordmark href="/admin/sessions" />
        </div>
      </header>
      <div className="flex w-full flex-1 flex-col gap-6 px-6 py-6 md:flex-row md:py-10">
        <AccountSidebar
          name="Admin"
          avatarUrl={null}
          unread={{ messages: 0, notifications: 0, sessions: 0 }}
          variant="admin"
        />
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <SiteFooterCompact />
    </div>
  )
}
