import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/admin-email'
import { buildAuthorizeUrl, signState } from '@/lib/instagram/meta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Admin-only: start the Instagram Login OAuth round-trip. The callback finishes
// it and stores the token.
export async function GET(): Promise<NextResponse> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json({ error: 'not found' }, { status: 404 })
  }
  return NextResponse.redirect(buildAuthorizeUrl(signState()))
}
