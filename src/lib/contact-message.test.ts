import { describe, expect, it } from 'vitest'
import { contactEmail, parseContactMessage } from './contact-message'

function form(fields: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

const valid = { name: ' Ana ', email: 'ana@vt.edu', message: 'Do you shoot at the pylons?' }

describe('parseContactMessage', () => {
  it('accepts a valid message and trims it', () => {
    expect(parseContactMessage(form(valid))).toEqual({
      ok: true,
      data: { name: 'Ana', email: 'ana@vt.edu', message: 'Do you shoot at the pylons?' },
    })
  })

  it('rejects a bad email with a friendly error', () => {
    const r = parseContactMessage(form({ ...valid, email: 'nope' }))
    expect(r).toEqual({ ok: false, bot: false, error: 'Please enter a valid email.' })
  })

  it('rejects a too-short message', () => {
    const r = parseContactMessage(form({ ...valid, message: 'hi' }))
    expect(r.ok).toBe(false)
  })

  it('flags a filled honeypot as a bot', () => {
    expect(parseContactMessage(form({ ...valid, website: 'spam.com' }))).toEqual({ ok: false, bot: true })
  })
})

describe('contactEmail', () => {
  it('escapes HTML and strips newlines from the subject', () => {
    const e = contactEmail({ name: 'A\r\nBcc: x', email: 'a@b.co', message: '<script>' })
    expect(e.subject).toBe('Contact form: A Bcc: x')
    expect(e.html).toContain('&lt;script&gt;')
    expect(e.html).not.toContain('<script>')
  })
})
