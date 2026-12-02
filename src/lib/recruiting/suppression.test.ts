import { describe, expect, it } from 'vitest'
import { isSuppressed, suppressionFor } from './suppression'

describe('suppressionFor', () => {
  it('derives email, its domain, and handle', () => {
    expect(suppressionFor({ contact_email: 'Jane@Studio.com', instagram_handle: '@janephoto' })).toEqual({
      email: 'jane@studio.com',
      domain: 'studio.com',
      handle: 'janephoto',
    })
  })

  it('falls back to the website host for the domain when there is no email', () => {
    expect(suppressionFor({ website: 'https://www.studio.com/x' }).domain).toBe('studio.com')
  })
})

describe('isSuppressed', () => {
  const list = [{ email: null, domain: 'studio.com', handle: null }]

  it('blocks a second address at a suppressed domain', () => {
    expect(isSuppressed({ contact_email: 'other@studio.com' }, list)).toBe(true)
  })

  it('blocks by handle', () => {
    expect(isSuppressed({ instagram_handle: '@janephoto' }, [{ email: null, domain: null, handle: 'janephoto' }])).toBe(true)
  })

  it('leaves unrelated leads alone', () => {
    expect(isSuppressed({ contact_email: 'someone@elsewhere.com' }, list)).toBe(false)
  })
})
