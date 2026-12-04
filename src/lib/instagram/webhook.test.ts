import { describe, it, expect } from 'vitest'
import { createHmac } from 'node:crypto'
import { verifyWebhookSignature, parseCommentEvents } from './webhook'

const SECRET = 'test_app_secret'
function sign(body: string): string {
  return 'sha256=' + createHmac('sha256', SECRET).update(body).digest('hex')
}

describe('verifyWebhookSignature', () => {
  const body = JSON.stringify({ object: 'instagram', entry: [] })

  it('accepts a correct signature', () => {
    expect(verifyWebhookSignature(body, sign(body), SECRET)).toBe(true)
  })

  it('rejects a wrong signature', () => {
    expect(verifyWebhookSignature(body, sign('tampered'), SECRET)).toBe(false)
  })

  it('rejects a missing signature or secret', () => {
    expect(verifyWebhookSignature(body, null, SECRET)).toBe(false)
    expect(verifyWebhookSignature(body, sign(body), undefined)).toBe(false)
  })
})

describe('parseCommentEvents', () => {
  it('parses a comment event', () => {
    const payload = {
      object: 'instagram',
      entry: [
        {
          id: 'acct_1',
          changes: [{ field: 'comments', value: { id: 'c1', text: 'WAITLIST', from: { id: 'user_9' } } }],
        },
      ],
    }
    expect(parseCommentEvents(payload)).toEqual([
      { igAccountId: 'acct_1', commentId: 'c1', commentText: 'WAITLIST', commenterId: 'user_9' },
    ])
  })

  it('ignores the account\'s own comments', () => {
    const payload = {
      object: 'instagram',
      entry: [{ id: 'acct_1', changes: [{ field: 'comments', value: { id: 'c1', text: 'hi', from: { id: 'acct_1' } } }] }],
    }
    expect(parseCommentEvents(payload)).toEqual([])
  })

  it('ignores non-comment changes and non-instagram objects', () => {
    expect(
      parseCommentEvents({ object: 'instagram', entry: [{ id: 'a', changes: [{ field: 'mentions', value: {} }] }] })
    ).toEqual([])
    expect(parseCommentEvents({ object: 'page', entry: [] })).toEqual([])
  })
})
