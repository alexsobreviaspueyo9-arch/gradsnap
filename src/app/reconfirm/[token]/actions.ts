'use server'

import { createServiceClient } from '@/lib/supabase/service'

const TOKEN_RE = /^[0-9a-f]{64}$/

// Public, no sign-in: the 64-hex token is the only credential (like the calendar
// feed). Sets reconfirmed_at on the matching confirmed booking; the service
// client is used because guard triggers lock booking columns for browser
// sessions. Non-destructive and idempotent — it only ever stamps the timestamp.
export async function reconfirmSession(token: string): Promise<{ ok: boolean }> {
  if (!TOKEN_RE.test(token)) return { ok: false }

  const { data, error } = await createServiceClient()
    .from('bookings')
    .update({ reconfirmed_at: new Date().toISOString() })
    .eq('reconfirm_token', token)
    .is('reconfirmed_at', null)
    .eq('status', 'confirmed')
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Reconfirm failed:', error.message)
    return { ok: false }
  }
  return { ok: Boolean(data) }
}
