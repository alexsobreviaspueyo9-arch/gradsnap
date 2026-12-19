import { PHOTOGRAPHER_SPECIALTIES } from '@/types/database'

// City, style and bio as edited on the photographer Profile page. These are
// setup steps (photographer-setup.ts) whose links point at Profile, so the
// form must be able to set them.

export const SPECIALTY_OTHER = 'Other'
export const SPECIALTY_OPTIONS = [...PHOTOGRAPHER_SPECIALTIES, SPECIALTY_OTHER] as const
export const BIO_MAX = 500

// A stored specialty outside the list (legacy free text) shows as "Other".
export function specialtyChoice(specialty: string | null): string {
  if (!specialty) return ''
  return (PHOTOGRAPHER_SPECIALTIES as readonly string[]).includes(specialty) ? specialty : SPECIALTY_OTHER
}

export function aboutUpdate(input: { city: string; specialty: string; specialtyOther: string; bio: string }) {
  const blankToNull = (v: string) => (v.trim() === '' ? null : v.trim())
  const isOther = input.specialty === SPECIALTY_OTHER
  return {
    city: blankToNull(input.city),
    specialty: input.specialty === '' ? null : input.specialty,
    specialty_other: isOther ? blankToNull(input.specialtyOther) : null,
    bio: blankToNull(input.bio),
  }
}
