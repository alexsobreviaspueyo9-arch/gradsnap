'use client'

import { useActionState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { sendContactMessage, type ContactState } from '@/app/contact/actions'

const FIELD =
  'min-h-11 rounded-lg border-transparent text-base placeholder:text-[color:var(--ed-ink-2)] md:text-base'
// Inline so it beats the unlayered `[data-slot='input'] { background: var(--card) }`
// rule in globals.css, which turns fields dark in dark mode.
const FIELD_STYLE = { backgroundColor: 'var(--ed-on-dark)', color: 'var(--ed-ink)' }
const LABEL = 'ed-meta text-[color:var(--ed-on-dark-2)]'

const INITIAL: ContactState = { status: 'idle' }

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, INITIAL)

  if (state.status === 'sent') {
    return (
      <p role="status" className="text-lg text-[color:var(--ed-on-dark)]">
        Thanks! Your message is on its way. We will get back to you soon.
      </p>
    )
  }

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="contact-name" className={LABEL}>Name</Label>
        <Input id="contact-name" name="name" required maxLength={100} autoComplete="name" className={`h-11 ${FIELD}`} style={FIELD_STYLE} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-email" className={LABEL}>Email</Label>
        <Input id="contact-email" name="email" type="email" required maxLength={200} autoComplete="email" className={`h-11 ${FIELD}`} style={FIELD_STYLE} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contact-message" className={LABEL}>Message</Label>
        <Textarea id="contact-message" name="message" required minLength={10} maxLength={5000} rows={5} className={FIELD} style={FIELD_STYLE} />
      </div>
      {/* Honeypot: hidden from people and assistive tech. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {state.status === 'error' ? (
        <p role="alert" className="text-base text-[color:var(--ed-on-dark)]">{state.error}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[var(--ed-orange)] px-6 text-base font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:bg-[var(--ed-orange-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-on-dark)] disabled:cursor-wait sm:w-auto sm:justify-self-start"
      >
        {pending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  )
}
