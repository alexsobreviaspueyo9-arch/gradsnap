'use server'

import { sendEmail } from '@/lib/resend'
import { CONTACT_EMAIL } from '@/lib/site'
import { contactEmail, parseContactMessage } from '@/lib/contact-message'

export type ContactState = { status: 'idle' | 'sent' | 'error'; error?: string }

// shortcut: honeypot only, no per-IP rate limit; add one (e.g. Upstash) if spam shows up.
export async function sendContactMessage(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const parsed = parseContactMessage(fd)
  if (!parsed.ok) {
    // Bots get a fake success so they don't retry.
    return parsed.bot ? { status: 'sent' } : { status: 'error', error: parsed.error }
  }
  const ok = await sendEmail({ to: CONTACT_EMAIL, replyTo: parsed.data.email, ...contactEmail(parsed.data) })
  return ok
    ? { status: 'sent' }
    : { status: 'error', error: `Something went wrong. Please email us at ${CONTACT_EMAIL}.` }
}
