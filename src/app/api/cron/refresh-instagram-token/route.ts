import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { decryptToken, encryptToken } from '@/lib/instagram/crypto'
import { refreshLongLivedToken } from '@/lib/instagram/meta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Vercel Cron (vercel.json) refreshes the ~60-day Instagram token well before it
// expires. Authorized with CRON_SECRET, same as the other crons.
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
  const results: { ig_user_id: string; status: 'refreshed' | 'failed' }[] = []

  for (const account of accounts ?? []) {
    try {
      const { accessToken, expiresIn } = await refreshLongLivedToken(decryptToken(account.access_token_encrypted))
      await service
        .from('ig_account')
        .update({
          access_token_encrypted: encryptToken(accessToken),
          expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
        })
        .eq('ig_user_id', account.ig_user_id)
      results.push({ ig_user_id: account.ig_user_id, status: 'refreshed' })
    } catch (err) {
      console.error('[ig-token-refresh]', account.ig_user_id, err instanceof Error ? err.message : err)
      results.push({ ig_user_id: account.ig_user_id, status: 'failed' })
    }
  }
  return NextResponse.json({ processed: results.length, results })
}
