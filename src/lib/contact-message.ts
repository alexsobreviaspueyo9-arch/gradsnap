import { z } from 'zod'
import { escapeHtml } from '@/lib/email-templates'

// Public contact form (/contact). Validated here because the action is
// reachable by anyone; `website` is a honeypot real people never fill in.
const schema = z.object({
  name: z.string().trim().min(1, 'Please add your name.').max(100, 'Name is too long.'),
  email: z.email('Please enter a valid email.').max(200),
  message: z
    .string()
    .trim()
    .min(10, 'Please write a little more (10+ characters).')
    .max(5000, 'Message is too long (5000 characters max).'),
  website: z.string().max(0).optional(),
})

export type ContactMessage = { name: string; email: string; message: string }

export type ParseResult =
  | { ok: true; data: ContactMessage }
  | { ok: false; bot: true }
  | { ok: false; bot: false; error: string }

export function parseContactMessage(fd: FormData): ParseResult {
  const raw = Object.fromEntries(
    ['name', 'email', 'message', 'website'].map((k) => [k, String(fd.get(k) ?? '')])
  )
  if (raw.website) return { ok: false, bot: true }
  const res = schema.safeParse(raw)
  if (!res.success) return { ok: false, bot: false, error: res.error.issues[0].message }
  const { name, email, message } = res.data
  return { ok: true, data: { name, email: email.trim(), message } }
}

export function contactEmail(m: ContactMessage) {
  return {
    subject: `Contact form: ${m.name.replace(/[\r\n]+/g, ' ')}`,
    text: `From: ${m.name} <${m.email}>\n\n${m.message}`,
    html: `<p><strong>${escapeHtml(m.name)}</strong> &lt;${escapeHtml(m.email)}&gt;</p><p style="white-space:pre-wrap">${escapeHtml(m.message)}</p>`,
  }
}
