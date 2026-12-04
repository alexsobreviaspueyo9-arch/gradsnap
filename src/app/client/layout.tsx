import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { enforceMfa } from '@/lib/mfa'
import { AccountSidebar } from '@/components/photographer/account-sidebar'
import { loadUnread } from '@/lib/account-badges'
import { Wordmark } from '@/components/brand/wordmark'
import { SiteFooterCompact } from '@/components/brand/site-footer-compact'

// Client account area (calendar, messages, sessions, profile, settings). Lives
// outside /dashboard and guards itself: signed-in client only.
export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await enforceMfa()

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .single()
  if (!profile) redirect('/') // admins have no profile row
  if (profile.role === 'photographer') redirect('/photographer')

  const unread = await loadUnread(supabase, 'client', user.id)
  const name = profile.full_name || 'Your account'

  return (
    <div className="dash-theme flex min-h-[100dvh] flex-col bg-background">
      <header className="border-b border-border">
        <div className="flex h-16 w-full items-center px-6">
          <Wordmark href="/client/calendar" />
        </div>
      </header>
      <div className="flex w-full flex-1 flex-col gap-6 px-6 py-6 md:flex-row md:py-10">
        <AccountSidebar name={name} avatarUrl={null} unread={unread} variant="client" />
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <SiteFooterCompact />
    </div>
  )
}
