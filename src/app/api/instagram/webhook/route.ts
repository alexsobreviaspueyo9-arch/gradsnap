import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { verifyWebhookSignature, parseCommentEvents, type CommentEvent } from '@/lib/instagram/webhook'
import { sendPrivateReply, sendCommentReply } from '@/lib/instagram/meta'
import { decryptToken } from '@/lib/instagram/crypto'
import { matchesKeyword, decideDm, renderDmText, isKillSwitchEnv } from '@/lib/marketing/dm'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET: Meta's subscription verification handshake.
export async function GET(request: NextRequest): Promise<NextResponse> {
  const p = request.nextUrl.searchParams
  if (p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === process.env.META_VERIFY_TOKEN) {
    return new NextResponse(p.get('hub.challenge') ?? '', { status: 200 })
  }
  return NextResponse.json({ error: 'verification failed' }, { status: 403 })
}

// POST: comment events. Verify signature, then for each comment send at most one
// private reply (plus optional public reply) for a matching active campaign.
// Idempotent per comment_id; never retries; always answers 200 fast so Meta does
// not redeliver (our dm_log claim stops a resend even if it does).
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rawBody = await request.text()
  const signature = request.headers.get('x-hub-signature-256')
  if (!verifyWebhookSignature(rawBody, signature, process.env.META_APP_SECRET)) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 })
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  try {
    for (const event of parseCommentEvents(payload as Parameters<typeof parseCommentEvents>[0])) {
      await processComment(event)
    }
  } catch (err) {
    // Log server-side; still answer 200 so Meta does not retry (resend is
    // prevented by the dm_log claim regardless).
    console.error('[ig-webhook] processing error', err instanceof Error ? err.message : err)
  }
  return NextResponse.json({ ok: true })
}

function utcDayStartIso(): string {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d.toISOString()
}

async function processComment(event: CommentEvent): Promise<void> {
  const service = createServiceClient()

  // Only our connected account's posts can trigger this.
  const { data: account } = await service
    .from('ig_account')
    .select('ig_user_id, access_token_encrypted, paused')
    .eq('ig_user_id', event.igAccountId)
    .maybeSingle()
  if (!account) return

  // First active campaign whose keyword matches, whole-word, case-insensitive.
  const { data: campaigns } = await service
    .from('dm_campaigns')
    .select('id, keyword, dm_text, public_reply_text, active, daily_cap')
    .eq('active', true)
    .order('created_at')
  const campaign = (campaigns ?? []).find((c) => matchesKeyword(event.commentText, c.keyword))
  if (!campaign) return // no keyword match -> do nothing, no log noise

  const { data: existing } = await service
    .from('dm_log')
    .select('comment_id')
    .eq('comment_id', event.commentId)
    .maybeSingle()

  const { count: sentToday } = await service
    .from('dm_log')
    .select('id', { count: 'exact', head: true })
    .eq('campaign_id', campaign.id)
    .eq('status', 'sent')
    .gte('created_at', utcDayStartIso())

  const decision = decideDm({
    matched: true,
    alreadyLogged: Boolean(existing),
    killSwitch: isKillSwitchEnv() || account.paused,
    sentToday: sentToday ?? 0,
    dailyCap: campaign.daily_cap,
  })

  if (decision === 'skip_duplicate' || decision === 'skip_no_match') return

  const logRow = { comment_id: event.commentId, campaign_id: campaign.id, ig_user_id: event.commenterId }

  if (decision === 'skip_killed' || decision === 'capped') {
    await service
      .from('dm_log')
      .upsert([{ ...logRow, status: decision === 'capped' ? 'capped' : 'skipped' }], {
        onConflict: 'comment_id',
        ignoreDuplicates: true,
      })
    return
  }

  // decision === 'send': claim the comment_id atomically. If the row already
  // exists (a concurrent redelivery won the race), stop — never send twice.
  const { data: claimed } = await service
    .from('dm_log')
    .upsert([{ ...logRow, status: 'sent' }], { onConflict: 'comment_id', ignoreDuplicates: true })
    .select('comment_id')
  if (!claimed || claimed.length === 0) return

  try {
    const token = decryptToken(account.access_token_encrypted)
    const text = renderDmText(campaign.dm_text, process.env.WAITLIST_URL)
    await sendPrivateReply(account.ig_user_id, token, event.commentId, text)
    if (campaign.public_reply_text?.trim()) {
      // Best-effort; a failed public reply does not undo the private reply.
      await sendCommentReply(token, event.commentId, renderDmText(campaign.public_reply_text, process.env.WAITLIST_URL)).catch(
        (e) => console.error('[ig-webhook] public reply failed', e instanceof Error ? e.message : e)
      )
    }
  } catch (err) {
    await service
      .from('dm_log')
      .update({ status: 'failed', error: (err instanceof Error ? err.message : String(err)).slice(0, 500) })
      .eq('comment_id', event.commentId)
  }
}
