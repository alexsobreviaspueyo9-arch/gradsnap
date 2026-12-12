import { Resend } from 'resend'

// gradsnap.app is verified in Resend; the same sender is used by Supabase SMTP.
const FROM = process.env.EMAIL_FROM || 'GradSnap <no-reply@gradsnap.app>'

export async function sendEmail(input: {
  to: string
  subject: string
  html: string
  text?: string
  replyTo?: string
  from?: string
  headers?: Record<string, string>
}): Promise<boolean> {
  const resend = new Resend(process.env.RESEND_API_KEY!)
  const { error } = await resend.emails.send({
    from: input.from ?? FROM,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    replyTo: input.replyTo,
    headers: input.headers,
  })

  if (error) {
    console.error('Resend send failed:', error)
    return false
  }
  return true
}
