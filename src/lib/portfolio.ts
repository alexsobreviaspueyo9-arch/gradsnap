// Client + server share these limits. The DB enforces them too via the bucket's
// file_size_limit + allowed_mime_types (see 20261210).
export const PORTFOLIO_MAX_BYTES = 5 * 1024 * 1024
export const PORTFOLIO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PORTFOLIO_MIN = 3
export const PORTFOLIO_MAX = 12

// Returns an error message, or null when the file is acceptable.
export function validatePhotoFile(file: { type: string; size: number }): string | null {
  if (!PORTFOLIO_TYPES.includes(file.type)) return 'Only JPG, PNG or WebP images are allowed.'
  if (file.size > PORTFOLIO_MAX_BYTES) return 'Each image must be 5 MB or less.'
  return null
}
