import { describe, expect, it } from 'vitest'
import { leadKeys, mergeRawLeads, normalizePhone, websiteHost, type RawLead } from './sources'

describe('normalizePhone', () => {
  it('keeps digits only and drops a US country code', () => {
    expect(normalizePhone('+1 (540) 555-0100')).toBe('5405550100')
    expect(normalizePhone('540-555-0100')).toBe('5405550100')
    expect(normalizePhone('15405550100')).toBe('5405550100')
  })
  it('rejects too-short or too-long numbers', () => {
    expect(normalizePhone('12345')).toBeNull()
    expect(normalizePhone('1234567890123456')).toBeNull()
    expect(normalizePhone('')).toBeNull()
  })
})

describe('websiteHost', () => {
  it('returns the bare host without www', () => {
    expect(websiteHost('https://www.Foo.com/portfolio')).toBe('foo.com')
    expect(websiteHost('foo.com')).toBe('foo.com')
  })
  it('ignores instagram and bad schemes', () => {
    expect(websiteHost('https://instagram.com/x')).toBeNull()
    expect(websiteHost('javascript:alert(1)')).toBeNull()
  })
})

describe('mergeRawLeads', () => {
  const web = (p: Partial<RawLead>): RawLead => ({ nombre: 'X', source: 'web_search', ...p })

  it('merges leads that share an identity key and unions sources', () => {
    const out = mergeRawLeads([
      web({ nombre: 'Jane Photo', website: 'https://janephoto.com', instagram_handle: 'janephoto' }),
      { nombre: 'Jane', source: 'csv', contact_email: 'jane@janephoto.com', instagram_handle: '@janephoto' },
    ])
    expect(out).toHaveLength(1)
    expect(out[0].sources.sort()).toEqual(['csv', 'web_search'])
    expect(out[0].contact_email).toBe('jane@janephoto.com')
    expect(out[0].website).toBe('https://janephoto.com')
  })

  it('keeps distinct photographers apart', () => {
    const out = mergeRawLeads([
      web({ nombre: 'A', instagram_handle: 'a_photo' }),
      web({ nombre: 'B', instagram_handle: 'b_photo' }),
    ])
    expect(out).toHaveLength(2)
  })

  it('drops a lead that matches an existing DB key', () => {
    const existing = leadKeys({ nombre: '', source: 'web_search', instagram_handle: 'known' })
    const out = mergeRawLeads([web({ nombre: 'Known', instagram_handle: 'known' })], existing)
    expect(out).toHaveLength(0)
  })

  it('skips rows with no name', () => {
    const out = mergeRawLeads([{ nombre: '  ', source: 'csv', phone: '5405550100' }])
    expect(out).toHaveLength(0)
  })
})
