import { describe, expect, it } from 'vitest'
import { parseWaitlist } from './waitlist'

function fd(fields: Record<string, string>): FormData {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  return form
}

describe('parseWaitlist', () => {
  it('accepts a full valid signup and normalises the email', () => {
    const res = parseWaitlist(
      fd({
        email: '  Grad@Example.COM ',
        role: 'student',
        graduation_date: '2027-05-15',
        utm_source: 'instagram',
        utm_medium: 'social',
        utm_campaign: 'seniors',
      })
    )
    expect(res).toEqual({
      ok: true,
      data: {
        email: 'grad@example.com',
        role: 'student',
        graduationDate: '2027-05-15',
        utmSource: 'instagram',
        utmMedium: 'social',
        utmCampaign: 'seniors',
      },
    })
  })

  it('treats a blank graduation date and missing utm as null', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'parent', graduation_date: '' }))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data.graduationDate).toBeNull()
      expect(res.data.utmSource).toBeNull()
    }
  })

  it('rejects an invalid email', () => {
    const res = parseWaitlist(fd({ email: 'not-an-email', role: 'other' }))
    expect(res).toMatchObject({ ok: false, bot: false })
  })

  it('rejects an unknown role', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'teacher' }))
    expect(res).toMatchObject({ ok: false, bot: false })
  })

  it('rejects a malformed graduation date', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'student', graduation_date: 'May 2027' }))
    expect(res).toMatchObject({ ok: false, bot: false })
  })

  it('flags a filled honeypot as a bot', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'student', website: 'spam' }))
    expect(res).toEqual({ ok: false, bot: true })
  })

  it('rejects an over-long utm value', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'student', utm_source: 'x'.repeat(151) }))
    expect(res).toMatchObject({ ok: false, bot: false })
  })
})
