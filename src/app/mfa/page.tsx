import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/admin-email'
import { homePath } from '@/lib/routing'
import { safeNextPath } from '@/lib/url'
import { CenteredShell } from '@/components/brand/centered-shell'
import { MfaChallenge } from '@/components/auth/mfa-challenge'
import type { UserRole } from '@/types/database'

export const metadata: Metadata = { title: 'Two-factor authentication — GradSnap' }

type Props = { searchParams: Promise<{ next?: string }> }

export default async function MfaPage({ searchParams }: Props) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const isAdmin = isAdminEmail(user.email)
  let role: UserRole | null = null
  if (!isAdmin) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()
    role = (profile?.role as UserRole | undefined) ?? null
  }
  const home = safeNextPath((await searchParams).next) ?? homePath({ isAdmin, role })

  // Nothing to verify (no factor, or already aal2): don't trap the user here.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (!aal || aal.currentLevel === 'aal2' || aal.nextLevel !== 'aal2') redirect(home)

  return (
    <CenteredShell>
      <MfaChallenge nextPath={home} />
    </CenteredShell>
  )
}
