import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { SettingsView } from '@/components/photographer/settings-view'
import { withPrefDefaults } from '@/lib/notification-prefs'

export const metadata: Metadata = { title: 'Settings — GradSnap' }

export default async function SettingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('listed')
    .eq('user_id', user.id)
    .single()
  const { data: prefs } = await supabase
    .from('notification_prefs')
    .select('email_new_booking, email_announcements')
    .eq('user_id', user.id)
    .maybeSingle()

  return (
    <SettingsView
      email={user.email ?? ''}
      provider={(user.app_metadata?.provider as string) ?? 'email'}
      listed={pp?.listed ?? true}
      prefs={withPrefDefaults(prefs)}
    />
  )
}
