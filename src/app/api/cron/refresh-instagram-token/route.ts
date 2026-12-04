import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { decryptToken } from '@/lib/instagram/crypto'
import { getTokenExpiry } from '@/lib/instagram/meta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Unified-login business tokens cannot be refreshed with an API call (unlike the
// old Instagram-login tokens), so this cron watches expiry instead of renewing:
// it re-reads each token's expiry, stores it, and logs a warning when a token is
// invalid or within 10 days of expiring so the admin reconnects in time.
// Authorized with CRON_SECRET, same as the other crons.
const WARN_WITHIN_MS = 10 * 24 * 60 * 60 * 1000

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const service = createServiceClient()
  const { data: accounts } = await service.from('ig_account').select('ig_user_id, access_token_encrypted')
  const results: { ig_user_id: string; status: 'ok' | 'expiring' | 'invalid' }[] = []

  for (const account of accounts ?? []) {
    try {
      const expiry = await getTokenExpiry(decryptToken(account.access_token_encrypted))
      await service
        .from('ig_account')
        .update({ expires_at: expiry ? expiry.toISOString() : null })
        .eq('ig_user_id', account.ig_user_id)
      const expiring = expiry !== null && expiry.getTime() - Date.now() <= WARN_WITHIN_MS
      if (expiring) console.warn('[ig-token] expiring soon, reconnect needed:', account.ig_user_id, expiry?.toISOString())
      results.push({ ig_user_id: account.ig_user_id, status: expiring ? 'expiring' : 'ok' })
    } catch (err) {
      console.error('[ig-token] token invalid, reconnect needed:', account.ig_user_id, err instanceof Error ? err.message : err)
      results.push({ ig_user_id: account.ig_user_id, status: 'invalid' })
    }
  }
  return NextResponse.json({ processed: results.length, results })
}
