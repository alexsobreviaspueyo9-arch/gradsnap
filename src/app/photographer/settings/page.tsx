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
    .select('id, listed')
    .eq('user_id', user.id)
    .single()
  const { data: prefs } = await supabase
    .from('notification_prefs')
    .select('email_new_booking, email_new_message, email_reminders, email_announcements')
    .eq('user_id', user.id)
    .maybeSingle()
  const { data: settings } = pp
    ? await supabase
        .from('photographer_settings')
        .select(
          'search_indexing, analytics_opt_out, min_notice_hours, booking_window_days, buffer_minutes, max_sessions_per_day'
        )
        .eq('photographer_id', pp.id)
        .maybeSingle()
    : { data: null }

  const { data: factors } = await supabase.auth.mfa.listFactors()
  const totpFactor = factors?.totp[0] ?? null

  return (
    <SettingsView
      email={user.email ?? ''}
      provider={(user.app_metadata?.provider as string) ?? 'email'}
      listed={pp?.listed ?? true}
      prefs={withPrefDefaults(prefs)}
      searchIndexing={settings?.search_indexing ?? true}
      analyticsOptOut={settings?.analytics_opt_out ?? false}
      mfaEnabled={totpFactor !== null}
      mfaFactorId={totpFactor?.id ?? null}
      bookingPrefs={{
        min_notice_hours: settings?.min_notice_hours ?? 24,
        booking_window_days: settings?.booking_window_days ?? 90,
        buffer_minutes: settings?.buffer_minutes ?? 0,
        max_sessions_per_day: settings?.max_sessions_per_day ?? null,
      }}
    />
  )
}
