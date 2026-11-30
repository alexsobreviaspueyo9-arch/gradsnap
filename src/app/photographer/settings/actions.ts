'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/resend'
import { CONTACT_EMAIL } from '@/lib/site'

type Result = { error: string } | { ok: true }

export async function updateEmail(email: string): Promise<Result> {
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ email })
  if (error) return { error: error.message }
  return { ok: true }
}

export async function updatePassword(current: string, next: string): Promise<Result> {
  if (next.length < 8) return { error: 'New password must be at least 8 characters.' }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Not signed in' }
  // Verify the current password before changing it.
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: current,
  })
  if (verifyError) return { error: 'Your current password is incorrect.' }
  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) return { error: error.message }
  return { ok: true }
}

export async function updateNotificationPrefs(prefs: {
  email_new_booking: boolean
  email_announcements: boolean
}): Promise<Result> {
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
