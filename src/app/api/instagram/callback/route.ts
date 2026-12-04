import { NextResponse, type NextRequest } from 'next/server'
import { SITE_URL } from '@/lib/site'
import { createServiceClient } from '@/lib/supabase/service'
import { encryptToken } from '@/lib/instagram/crypto'
import { verifyState, exchangeCodeForToken, getAssignedInstagramAccount, getTokenExpiry, subscribeToWebhooks } from '@/lib/instagram/meta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DONE = `${SITE_URL.replace(/\/+$/, '')}/admin/marketing`

// OAuth callback (Unified login): verify state, swap the code for the business
// token, find the assigned Instagram account, subscribe it to comment webhooks,
// and store the (encrypted) token + its expiry.
export async function GET(request: NextRequest): Promise<NextResponse> {
  const p = request.nextUrl.searchParams
  if (p.get('error')) return NextResponse.redirect(`${DONE}?ig=denied`)
  const code = p.get('code')
  if (!code || !verifyState(p.get('state'))) {
    return NextResponse.redirect(`${DONE}?ig=error`)
  }

  try {
    const { accessToken } = await exchangeCodeForToken(code)
    const { userId, username } = await getAssignedInstagramAccount(accessToken)
    await subscribeToWebhooks(userId, accessToken).catch(() => {}) // non-fatal; can retry from Meta
    const expiry = await getTokenExpiry(accessToken).catch(() => null)
    await createServiceClient()
      .from('ig_account')
      .upsert(
        {
          ig_user_id: userId,
          username,
          access_token_encrypted: encryptToken(accessToken),
          expires_at: expiry ? expiry.toISOString() : null,
        },
        { onConflict: 'ig_user_id' }
      )
    return NextResponse.redirect(`${DONE}?ig=connected`)
  } catch (err) {
    console.error('[ig-callback]', err instanceof Error ? err.message : err)
    return NextResponse.redirect(`${DONE}?ig=error`)
  }
}
