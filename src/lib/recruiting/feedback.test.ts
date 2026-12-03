import { describe, expect, it } from 'vitest'
import { diffText } from './feedback'

describe('diffText', () => {
  it('reports no change when the final equals the draft', () => {
    expect(diffText('Hi Sam\nBye', 'Hi Sam\nBye')).toEqual({ changed: false, diff: '' })
  })

  it('marks removed and added lines and keeps unchanged ones', () => {
    const r = diffText('Hi Sam\nOld line\nBye', 'Hi Sam\nNew line\nBye')
    expect(r.changed).toBe(true)
    expect(r.diff).toContain('  Hi Sam')
    expect(r.diff).toContain('- Old line')
    expect(r.diff).toContain('+ New line')
  })

  it('handles a pure addition', () => {
    const r = diffText('a', 'a\nb')
    expect(r.changed).toBe(true)
    expect(r.diff).toContain('+ b')
  })
})
