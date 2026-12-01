import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { enforceMfa } from '@/lib/mfa'
import { needsTermsAcceptance, PHOTOGRAPHER_TERMS_PATH } from '@/lib/photographer-terms'
import { AccountSidebar } from '@/components/photographer/account-sidebar'
import { loadUnread } from '@/lib/account-badges'
import { loadSetupProgress } from '@/lib/photographer-setup-data'
import { Wordmark } from '@/components/brand/wordmark'
import { SiteFooterCompact } from '@/components/brand/site-footer-compact'

// Shell for the photographer account area. Not proxied (it lives outside
// /dashboard), so it guards itself: signed-in photographer with accepted terms.
export default async function PhotographerLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await enforceMfa()

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()
  if (!pp) redirect('/')
  if (needsTermsAcceptance(pp)) redirect(PHOTOGRAPHER_TERMS_PATH)

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const name = pp.display_name || profile?.full_name || 'Your account'
  const [unread, setup] = await Promise.all([
    loadUnread(supabase, 'photographer', user.id),
    loadSetupProgress(supabase, pp.id),
  ])

  return (
    <div className="dash-theme flex min-h-[100dvh] flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          <Wordmark href="/photographer/profile" />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:py-10">
        <AccountSidebar
          name={name}
          avatarUrl={pp.avatar_url}
          unread={unread}
          variant="photographer"
          setup={{ complete: setup.complete, percent: setup.percent }}
        />
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <SiteFooterCompact />
    </div>
  )
}
