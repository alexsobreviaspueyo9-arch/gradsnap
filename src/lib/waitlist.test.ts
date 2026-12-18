import { describe, expect, it } from 'vitest'
import { parseWaitlist, waitlistEventProps } from './waitlist'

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
        market: 'M2',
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
        market: 'M2',
        utmSource: 'instagram',
        utmMedium: 'social',
        utmCampaign: 'seniors',
      },
    })
  })

  it('drops an unknown market instead of rejecting the signup', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'student', market: 'M99' }))
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.data.market).toBeNull()
  })

  it('keeps a valid market and defaults a missing one to null', () => {
    const withMarket = parseWaitlist(fd({ email: 'a@b.com', role: 'student', market: 'M5' }))
    const without = parseWaitlist(fd({ email: 'a@b.com', role: 'student' }))
    expect(withMarket.ok && withMarket.data.market).toBe('M5')
    expect(without.ok && without.data.market).toBeNull()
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

describe('waitlistEventProps', () => {
  it('sends market, utm_source, role and graduation_date, never the email', () => {
    const res = parseWaitlist(
      fd({
        email: 'grad@example.com',
        role: 'parent',
        graduation_date: '2027-05-15',
        market: 'M3',
        utm_source: 'instagram',
        utm_medium: 'social',
        utm_campaign: 'parents',
      })
    )
    if (!res.ok) throw new Error('expected a valid signup')

    const props = waitlistEventProps(res.data)

    expect(props).toEqual({ market: 'M3', utm_source: 'instagram', role: 'parent', graduation_date: '2027-05-15' })
    expect(JSON.stringify(props)).not.toContain('example.com')
  })

  it('sends nulls for a signup without market, UTM or date', () => {
    const res = parseWaitlist(fd({ email: 'a@b.com', role: 'student' }))
    if (!res.ok) throw new Error('expected a valid signup')

    expect(waitlistEventProps(res.data)).toEqual({ market: null, utm_source: null, role: 'student', graduation_date: null })
  })
})
