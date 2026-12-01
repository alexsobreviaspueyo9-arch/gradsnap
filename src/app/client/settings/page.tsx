import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ClientSettingsView } from '@/components/client/client-settings-view'

export const metadata: Metadata = { title: 'Settings — GradSnap' }

export default async function ClientSettingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: factors } = await supabase.auth.mfa.listFactors()
  const totp = factors?.totp[0] ?? null

  return (
    <ClientSettingsView
      email={user.email ?? ''}
      provider={(user.app_metadata?.provider as string) ?? 'email'}
      mfaEnabled={totp !== null}
      mfaFactorId={totp?.id ?? null}
    />
  )
}
