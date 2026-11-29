// Accept "@handle", "handle", or a full URL and return a normalized profile URL
// (or null when empty/invalid). `base` is the profile URL prefix.
export function socialUrl(base: string, input: string | null | undefined): string | null {
  const value = (input ?? '').trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value)) {
    try {
      return new URL(value).toString()
    } catch {
      return null
    }
  }
  const handle = value.replace(/^@+/, '').replace(/\s+/g, '')
  return handle ? `${base}${handle}` : null
}

export const INSTAGRAM_BASE = 'https://instagram.com/'
export const TIKTOK_BASE = 'https://www.tiktok.com/@'
