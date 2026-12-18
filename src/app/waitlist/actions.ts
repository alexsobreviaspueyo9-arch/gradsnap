'use server'

import { createClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/resend'
import { waitlistWelcomeEmail } from '@/lib/email-templates'
import { SITE_URL } from '@/lib/site'
import { parseWaitlist, waitlistEventProps, type WaitlistEventProps } from '@/lib/waitlist'

// `event` is set only for a real (saved) signup, never for the bot fake-success.
export type WaitlistState = { status: 'idle' | 'joined' | 'error'; error?: string; event?: WaitlistEventProps }

const WELCOME_FROM = 'GradSnap <hello@gradsnap.app>'

// shortcut: honeypot only, no per-IP rate limit; add one (e.g. Upstash) if spam shows up.
export async function joinWaitlist(_prev: WaitlistState, fd: FormData): Promise<WaitlistState> {
  const parsed = parseWaitlist(fd)
  if (!parsed.ok) {
    // Bots get a fake success so they don't retry.
    return parsed.bot ? { status: 'joined' } : { status: 'error', error: parsed.error }
  }
  const { email, role, graduationDate, market, utmSource, utmMedium, utmCampaign } = parsed.data

  const supabase = await createClient()
  const { data: token, error } = await supabase.rpc('join_waitlist', {
    p_email: email,
    p_role: role,
    p_graduation_date: graduationDate,
    p_market: market,
    p_utm_source: utmSource,
    p_utm_medium: utmMedium,
    p_utm_campaign: utmCampaign,
  })
  if (error || !token) {
    console.error('join_waitlist failed:', error)
    return { status: 'error', error: 'Something went wrong. Please try again.' }
  }

  // The signup is saved; a failed welcome email must not fail the join.
  const unsubscribeUrl = `${SITE_URL}/waitlist/unsubscribe?token=${token}`
  const ok = await sendEmail({
    to: email,
    from: WELCOME_FROM,
    replyTo: WELCOME_FROM,
    headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
    ...waitlistWelcomeEmail({ unsubscribeUrl }),
  })
  if (!ok) console.error('waitlist welcome email failed for', email)

  return { status: 'joined', event: waitlistEventProps(parsed.data) }
}
