import { describe, expect, it } from 'vitest'
import { parseCsvLeads } from './csv'

describe('parseCsvLeads', () => {
  it('maps header aliases and parses rows', () => {
    const { leads } = parseCsvLeads(
      'Name,Instagram,Website,Email,Phone,City\nJane Photo,@janephoto,janephoto.com,jane@x.com,540-555-0100,Blacksburg'
    )
    expect(leads).toHaveLength(1)
    expect(leads[0]).toMatchObject({
      nombre: 'Jane Photo',
      instagram_handle: '@janephoto',
      website: 'janephoto.com',
      contact_email: 'jane@x.com',
      phone: '540-555-0100',
      zona: 'Blacksburg',
      source: 'csv',
    })
  })

  it('requires a name column in the header', () => {
    const { leads } = parseCsvLeads('Instagram,Email\n@x,x@y.com')
    expect(leads).toHaveLength(0)
  })

  it('skips rows with no name value and reports them invalid', () => {
    const { leads, invalid } = parseCsvLeads('Name,Email\n,orphan@x.com\nReal,real@x.com')
    expect(leads).toHaveLength(1)
    expect(invalid).toEqual([',orphan@x.com'])
  })

  it('strips surrounding quotes', () => {
    const { leads } = parseCsvLeads('Name,City\n"Jane Photo","Roanoke"')
    expect(leads[0].nombre).toBe('Jane Photo')
    expect(leads[0].zona).toBe('Roanoke')
  })

  it('returns nothing for empty input', () => {
    expect(parseCsvLeads('').leads).toHaveLength(0)
  })
})
