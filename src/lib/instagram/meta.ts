import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { SITE_URL } from '@/lib/site'

// Minimal Meta client for the comment-to-DM feature, using "Instagram API with
// Unified login" (Facebook Login for Business). The connected token is a
// business token that works on graph.facebook.com; the Instagram messaging
// endpoints keep the same paths there.
//
// NOTE: META_APP_ID / META_APP_SECRET here are the *Facebook* App ID + App
// Secret (App dashboard -> App settings -> Basic). The same secret signs the
// webhook. META_LOGIN_CONFIG_ID is the id of the Facebook Login for Business
// configuration (it carries the permissions + the Instagram asset picker).
const GRAPH_VERSION = 'v23.0'
const FB_GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`
const FB_OAUTH_DIALOG = 'https://www.facebook.com/dialog/oauth'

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
function configId(): string {
  const v = process.env.META_LOGIN_CONFIG_ID
  if (!v) throw new Error('META_LOGIN_CONFIG_ID not set')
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
  const res = await fetch(`${FB_GRAPH}/${igAccountId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ recipient: { comment_id: commentId }, message: { text } }),
  })
  await graphOk(res)
}

// Optional public reply under the comment.
export async function sendCommentReply(accessToken: string, commentId: string, text: string): Promise<void> {
  const res = await fetch(`${FB_GRAPH}/${commentId}/replies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ message: text }),
  })
  await graphOk(res)
}

// --- OAuth (Unified / Facebook Login for Business) ---------------------------

// The configuration carries permissions + the asset picker, so there is no scope
// parameter. prompt=login so even an already-signed-in browser re-authenticates.
export function buildAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: appId(),
    config_id: configId(),
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    prompt: 'login',
    state,
  })
  return `${FB_OAUTH_DIALOG}?${params.toString()}`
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

// Exchange the OAuth code for the final business token (already long-lived; a
// Unified login code yields the final token directly).
export async function exchangeCodeForToken(code: string): Promise<{ accessToken: string }> {
  const url = new URL(`${FB_GRAPH}/oauth/access_token`)
  url.searchParams.set('client_id', appId())
  url.searchParams.set('client_secret', appSecret())
  url.searchParams.set('redirect_uri', REDIRECT_URI)
  url.searchParams.set('code', code)
  const data = await graphOk<{ access_token: string }>(await fetch(url))
  return { accessToken: data.access_token }
}

// The Instagram professional account(s) the client assigned during login. With a
// Unified token `me` is the system user, so the account is named by id. Returns
// the first assigned account.
export async function getAssignedInstagramAccount(accessToken: string): Promise<{ userId: string; username: string | null }> {
  const url = new URL(`${FB_GRAPH}/me/assigned_instagram_accounts`)
  url.searchParams.set('fields', 'id,username')
  url.searchParams.set('access_token', accessToken)
  const data = await graphOk<{ data?: { id: string; username?: string }[] }>(await fetch(url))
  const first = data.data?.[0]
  if (!first) {
    throw new Error('No Instagram account is assigned to this login. Add it in the login configuration and connect again.')
  }
  return { userId: first.id, username: first.username ?? null }
}

// When the token expires (null = never). Read via debug_token, asked with the
// app's own token. Used to show/refresh the stored expiry.
export async function getTokenExpiry(accessToken: string): Promise<Date | null> {
  const url = new URL(`${FB_GRAPH}/debug_token`)
  url.searchParams.set('input_token', accessToken)
  url.searchParams.set('access_token', `${appId()}|${appSecret()}`)
  const data = await graphOk<{ data?: { expires_at?: number; is_valid?: boolean } }>(await fetch(url))
  const expiresAt = data.data?.expires_at
  return expiresAt ? new Date(expiresAt * 1000) : null
}

// Subscribe the Instagram account to comment webhooks so events start arriving.
export async function subscribeToWebhooks(igAccountId: string, accessToken: string): Promise<void> {
  const res = await fetch(`${FB_GRAPH}/${igAccountId}/subscribed_apps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ subscribed_fields: ['comments'] }),
  })
  await graphOk(res)
}
