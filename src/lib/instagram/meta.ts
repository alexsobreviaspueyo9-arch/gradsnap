import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { SITE_URL } from '@/lib/site'

// Minimal Meta "Instagram API with Instagram Login" client — only the calls the
// comment-to-DM feature needs. Private reply, public comment reply, the OAuth
// code->token exchange, and the 60-day long-lived token + refresh.
//
// NOTE: META_APP_ID / META_APP_SECRET here must be the *Instagram* app's ID and
// secret (Meta App Dashboard -> Instagram -> API setup with Instagram login),
// not the Facebook App ID. The same secret signs the webhook.
const GRAPH_VERSION = 'v23.0'
const IG_GRAPH = `https://graph.instagram.com/${GRAPH_VERSION}`
const IG_OAUTH_AUTHORIZE = 'https://www.instagram.com/oauth/authorize'
const IG_OAUTH_TOKEN = 'https://api.instagram.com/oauth/access_token'
const SCOPES = 'instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments'

export const REDIRECT_URI = `${SITE_URL.replace(/\/+$/, '')}/api/instagram/callback`

function appId(): string {
  const v = process.env.META_APP_ID
  if (!v) throw new Error('META_APP_ID not set')
  return v
}
function appSecret(): string {
  const v = process.env.META_APP_SECRET
  if (!v) throw new Error('META_APP_SECRET not set')
  return v
}

async function graphOk<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || (data as { error?: unknown }).error) {
    const err = (data as { error?: { message?: string; code?: number; error_subcode?: number } }).error
    throw new Error(`Meta API ${res.status} [code=${err?.code ?? '-'} sub=${err?.error_subcode ?? '-'}]: ${err?.message ?? 'unknown'}`)
  }
  return data as T
}

// Private reply to a comment: one DM, once per comment, within Meta's window.
// An ineligible comment throws (logged as failed, never retried).
export async function sendPrivateReply(igAccountId: string, accessToken: string, commentId: string, text: string): Promise<void> {
  const res = await fetch(`${IG_GRAPH}/${igAccountId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ recipient: { comment_id: commentId }, message: { text } }),
  })
  await graphOk(res)
}

// Optional public reply under the comment.
export async function sendCommentReply(accessToken: string, commentId: string, text: string): Promise<void> {
  const res = await fetch(`${IG_GRAPH}/${commentId}/replies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ message: text }),
  })
  await graphOk(res)
}

// --- OAuth (Instagram Login) --------------------------------------------------

export function buildAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: appId(),
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    response_type: 'code',
    state,
  })
  return `${IG_OAUTH_AUTHORIZE}?${params.toString()}`
}

// Signed, short-lived CSRF state for the connect round-trip.
export function signState(): string {
  const payload = String(Date.now())
  const sig = createHmac('sha256', appSecret()).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

export function verifyState(state: string | null): boolean {
  if (!state) return false
  const [payload, sig] = state.split('.')
  if (!payload || !sig) return false
  const expected = createHmac('sha256', appSecret()).update(payload).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false
  const ts = Number(payload)
  if (!Number.isFinite(ts)) return false
  const age = Date.now() - ts
  return age >= 0 && age <= 10 * 60 * 1000
}

// Short-lived token + the Instagram user id for the authenticated account.
export async function exchangeCodeForToken(code: string): Promise<{ accessToken: string; userId: string }> {
  const body = new URLSearchParams({
    client_id: appId(),
    client_secret: appSecret(),
    grant_type: 'authorization_code',
    redirect_uri: REDIRECT_URI,
    code,
  })
  const res = await fetch(IG_OAUTH_TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
  const data = await graphOk<{ access_token: string; user_id: number | string }>(res)
  return { accessToken: data.access_token, userId: String(data.user_id) }
}

// Exchange the short-lived token for a ~60-day one.
export async function getLongLivedToken(shortToken: string): Promise<{ accessToken: string; expiresIn: number }> {
  const url = new URL(`${IG_GRAPH}/access_token`)
  url.searchParams.set('grant_type', 'ig_exchange_token')
  url.searchParams.set('client_secret', appSecret())
  url.searchParams.set('access_token', shortToken)
  const data = await graphOk<{ access_token: string; expires_in?: number }>(await fetch(url))
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 5_184_000 }
}

// Refresh a long-lived token (valid again for ~60 days). Used by the cron.
export async function refreshLongLivedToken(longToken: string): Promise<{ accessToken: string; expiresIn: number }> {
  const url = new URL(`${IG_GRAPH}/refresh_access_token`)
  url.searchParams.set('grant_type', 'ig_refresh_token')
  url.searchParams.set('access_token', longToken)
  const data = await graphOk<{ access_token: string; expires_in?: number }>(await fetch(url))
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 5_184_000 }
}

// The connected account's own id + username, and subscribe it to comment/message
// webhooks so events start arriving.
export async function getMe(accessToken: string): Promise<{ userId: string; username: string | null }> {
  const url = new URL(`${IG_GRAPH}/me`)
  url.searchParams.set('fields', 'user_id,username')
  url.searchParams.set('access_token', accessToken)
  const data = await graphOk<{ user_id?: string; id?: string; username?: string }>(await fetch(url))
  return { userId: String(data.user_id ?? data.id), username: data.username ?? null }
}

export async function subscribeToWebhooks(igAccountId: string, accessToken: string): Promise<void> {
  const res = await fetch(`${IG_GRAPH}/${igAccountId}/subscribed_apps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ subscribed_fields: ['comments'] }),
  })
  await graphOk(res)
}
