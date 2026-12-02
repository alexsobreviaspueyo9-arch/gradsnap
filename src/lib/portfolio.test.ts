import { describe, it, expect } from 'vitest'
import { validatePhotoFile, PORTFOLIO_MAX_BYTES } from './portfolio'

describe('validatePhotoFile', () => {
  it('accepts jpg/png/webp under 5 MB', () => {
    expect(validatePhotoFile({ type: 'image/jpeg', size: 1_000 })).toBeNull()
    expect(validatePhotoFile({ type: 'image/png', size: 1_000 })).toBeNull()
    expect(validatePhotoFile({ type: 'image/webp', size: PORTFOLIO_MAX_BYTES })).toBeNull()
  })

  it('rejects the wrong type', () => {
    expect(validatePhotoFile({ type: 'image/gif', size: 1_000 })).toMatch(/JPG, PNG or WebP/)
    expect(validatePhotoFile({ type: 'application/pdf', size: 1_000 })).toMatch(/JPG, PNG or WebP/)
  })

  it('rejects files over 5 MB', () => {
    expect(validatePhotoFile({ type: 'image/jpeg', size: PORTFOLIO_MAX_BYTES + 1 })).toMatch(/5 MB/)
  })
})
