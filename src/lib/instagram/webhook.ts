import { createHmac, timingSafeEqual } from 'node:crypto'

// Verify Meta's X-Hub-Signature-256: "sha256=<hex hmac of the raw body>", keyed
// with the app secret. Constant-time compare; any shape mismatch is a reject.
export function verifyWebhookSignature(rawBody: string, signature: string | null, appSecret: string | undefined): boolean {
  if (!signature || !appSecret) return false
  const expected = 'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex')
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export type CommentEvent = {
  igAccountId: string // the account that owns the post (entry.id)
  commentId: string
  commentText: string
  commenterId: string
}

type WebhookPayload = {
  object?: string
  entry?: Array<{
    id?: string
    changes?: Array<{
      field?: string
      value?: { id?: string; comment_id?: string; text?: string; from?: { id?: string } }
    }>
  }>
}

// Pull only the comment events. Drops anything but Instagram comments, and the
// account's own comments (a private reply to yourself is rejected by Meta).
export function parseCommentEvents(payload: WebhookPayload): CommentEvent[] {
  if (payload?.object !== 'instagram') return []
  const events: CommentEvent[] = []
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== 'comments') continue
      const v = change.value ?? {}
      const igAccountId = entry.id
      const commentId = v.id ?? v.comment_id
      const commenterId = v.from?.id
      if (!igAccountId || !commentId || !commenterId) continue
      if (commenterId === igAccountId) continue // our own comment
      events.push({ igAccountId, commentId, commentText: v.text ?? '', commenterId })
    }
  }
  return events
}
