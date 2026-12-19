import { describe, expect, it } from 'vitest'
import { aboutUpdate, specialtyChoice } from './photographer-about'

describe('aboutUpdate', () => {
  it('trims the values and keeps a listed style', () => {
    expect(aboutUpdate({ city: ' Blacksburg ', specialty: 'Editorial', specialtyOther: 'ignored', bio: ' Hi. ' })).toEqual({
      city: 'Blacksburg',
      specialty: 'Editorial',
      specialty_other: null,
      bio: 'Hi.',
    })
  })

  it('saves blanks as null so the setup step stays pending', () => {
    expect(aboutUpdate({ city: '  ', specialty: '', specialtyOther: '', bio: '   ' })).toEqual({
      city: null,
      specialty: null,
      specialty_other: null,
      bio: null,
    })
  })

  it('keeps the free-text style only when Other is chosen', () => {
    expect(aboutUpdate({ city: '', specialty: 'Other', specialtyOther: ' Film ', bio: '' }).specialty_other).toBe('Film')
  })
})

describe('specialtyChoice', () => {
  it('maps a listed style to itself, unknown text to Other, and null to blank', () => {
    expect(specialtyChoice('Editorial')).toBe('Editorial')
    expect(specialtyChoice('Film noir')).toBe('Other')
    expect(specialtyChoice(null)).toBe('')
  })
})
