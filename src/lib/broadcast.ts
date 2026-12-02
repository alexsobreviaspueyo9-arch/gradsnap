export const BROADCAST_AUDIENCES = ['photographers', 'clients', 'everyone'] as const
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number]

// A broadcast link is valid when empty, an internal path, or an https URL.
export function isValidBroadcastLink(link: string): boolean {
  if (link === '') return true
  if (link.startsWith('/')) return true
  try {
    return new URL(link).protocol === 'https:'
  } catch {
    return false
  }
}

export function isBroadcastAudience(value: string): value is BroadcastAudience {
  return (BROADCAST_AUDIENCES as readonly string[]).includes(value)
}
