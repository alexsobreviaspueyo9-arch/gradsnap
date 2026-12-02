import { describe, it, expect } from 'vitest'
import { isValidBroadcastLink, isBroadcastAudience } from './broadcast'

describe('isValidBroadcastLink', () => {
  it('accepts empty, internal paths and https URLs', () => {
    expect(isValidBroadcastLink('')).toBe(true)
    expect(isValidBroadcastLink('/photographers')).toBe(true)
    expect(isValidBroadcastLink('https://gradsnap.app')).toBe(true)
  })
  it('rejects http, javascript and junk', () => {
    expect(isValidBroadcastLink('http://x.com')).toBe(false)
    expect(isValidBroadcastLink('javascript:alert(1)')).toBe(false)
    expect(isValidBroadcastLink('not a url')).toBe(false)
  })
})

describe('isBroadcastAudience', () => {
  it('allows only the three audiences', () => {
    expect(isBroadcastAudience('photographers')).toBe(true)
    expect(isBroadcastAudience('clients')).toBe(true)
    expect(isBroadcastAudience('everyone')).toBe(true)
    expect(isBroadcastAudience('admins')).toBe(false)
  })
})
