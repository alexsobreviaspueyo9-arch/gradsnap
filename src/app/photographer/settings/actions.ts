'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { sendEmail } from '@/lib/resend'
import { CONTACT_EMAIL } from '@/lib/site'
import type { NotificationPrefs } from '@/lib/notification-prefs'

type Result = { error: string } | { ok: true }

// Sensitive changes (email, password) require the elevated session when the
// account has two-factor enabled: a factor exists (nextLevel aal2) but the
// session hasn't cleared it (currentLevel below aal2). Returns an error string
// when the step is still owed, or null when it's fine to proceed.
async function mfaStepOwed(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<string | null> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (data && data.currentLevel !== 'aal2' && data.nextLevel === 'aal2') {
    return 'Please complete two-factor authentication before changing this.'
  }
  return null
}

// Security alerts are always sent (not toggleable): an in-app notification + email.
async function sendSecurityAlert(userId: string, email: string, what: string): Promise<void> {
  const service = createServiceClient()
  await service.from('notifications').insert({
    user_id: userId,
    type: 'security_alert',
    title: 'Security update',
    body: `${what} was changed on your account.`,
    link: '/photographer/settings',
    source: 'system',
  })
  await sendEmail({
    to: email,
    subject: 'Security update on your GradSnap account',
    html: `<p>${what} was changed on your GradSnap account. If this wasn't you, contact us right away.</p>`,
    text: `${what} was changed on your GradSnap account. If this wasn't you, contact us right away.`,
  }).catch(() => {})
}

export async function updateEmail(email: string): Promise<Result> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Not signed in' }
  const owed = await mfaStepOwed(supabase)
  if (owed) return { error: owed }
  const { error } = await supabase.auth.updateUser({ email })
  if (error) return { error: error.message }
  await sendSecurityAlert(user.id, user.email, 'Your email')
  return { ok: true }
}

export async function updatePassword(current: string, next: string): Promise<Result> {
  if (next.length < 8) return { error: 'New password must be at least 8 characters.' }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Not signed in' }
  const owed = await mfaStepOwed(supabase)
  if (owed) return { error: owed }
  // Verify the current password before changing it.
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: current,
  })
  if (verifyError) return { error: 'Your current password is incorrect.' }
  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) return { error: error.message }
  await sendSecurityAlert(user.id, user.email, 'Your password')
  return { ok: true }
}

export async function updateNotificationPrefs(prefs: NotificationPrefs): Promise<Result> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }
  const { error } = await supabase
    .from('notification_prefs')
    .upsert({ user_id: user.id, ...prefs, updated_at: new Date().toISOString() })
  if (error) return { error: error.message }
  return { ok: true }
}

type PrivacySettings = {
  search_indexing?: boolean
  analytics_opt_out?: boolean
}

export async function updatePrivacySettings(update: PrivacySettings): Promise<Result> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }
  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id')
    .eq('user_id', user.id)
    .single()
  if (!pp) return { error: 'Photographer profile not found' }
  const { error } = await supabase
    .from('photographer_settings')
    .upsert({ photographer_id: pp.id, ...update, updated_at: new Date().toISOString() })
  if (error) return { error: error.message }
  return { ok: true }
}

const NOTICE_HOURS = [0, 12, 24, 48, 72, 168]
const WINDOW_DAYS = [30, 60, 90, 180]
const BUFFER_MINUTES = [0, 15, 30, 60]

export type BookingPreferences = {
  min_notice_hours: number
  booking_window_days: number
  buffer_minutes: number
  max_sessions_per_day: number | null
}

export async function updateBookingPreferences(prefs: BookingPreferences): Promise<Result> {
  if (
    !NOTICE_HOURS.includes(prefs.min_notice_hours) ||
    !WINDOW_DAYS.includes(prefs.booking_window_days) ||
    !BUFFER_MINUTES.includes(prefs.buffer_minutes) ||
    (prefs.max_sessions_per_day !== null &&
      (prefs.max_sessions_per_day < 1 || prefs.max_sessions_per_day > 10))
  ) {
    return { error: 'Those booking preferences are out of range.' }
  }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }
  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id')
    .eq('user_id', user.id)
    .single()
  if (!pp) return { error: 'Photographer profile not found' }
  const { error } = await supabase
    .from('photographer_settings')
    .upsert({ photographer_id: pp.id, ...prefs, updated_at: new Date().toISOString() })
  if (error) return { error: error.message }
  return { ok: true }
}

export async function updateListed(listed: boolean): Promise<Result> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }
  const { error } = await supabase.from('photographer_profiles').update({ listed }).eq('user_id', user.id)
  if (error) return { error: error.message }
  return { ok: true }
}

export async function requestAccountDeletion(): Promise<Result> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Not signed in' }
  // We never delete automatically; a human follows up.
  await sendEmail({
    to: CONTACT_EMAIL,
    subject: 'Account deletion request',
    html: `<p>${user.email} (id ${user.id}) requested account deletion.</p>`,
    text: `${user.email} (id ${user.id}) requested account deletion.`,
  })
  return { ok: true }
}

export async function signOutEverywhere(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: 'global' })
  redirect('/')
}
