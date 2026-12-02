// Follow-up timing, section 3. Pure: given a lead's sent messages and whether
// it has replied, decide if a follow-up draft is due, or if the lead should be
// closed. A follow-up is due 5 days after the last send with no reply; at most
// 2 follow-ups, then the lead is closed.

export const FOLLOWUP_AFTER_DAYS = 5
export const MAX_FOLLOWUPS = 2
const DAY_MS = 24 * 60 * 60 * 1000

export type SentMessage = { follow_up_number: number; sent_at: string | null }

export type FollowUpDecision =
  | { action: 'none' }
  | { action: 'followup'; number: number } // the follow_up_number to create
  | { action: 'close' }

export function followUpDecision(input: {
  replied: boolean
  closed: boolean
  sent: readonly SentMessage[]
  now?: Date
}): FollowUpDecision {
  if (input.replied || input.closed) return { action: 'none' }

  const sent = input.sent.filter((m) => m.sent_at)
  if (sent.length === 0) return { action: 'none' } // nothing sent yet

  const last = sent.reduce((a, b) => (a.follow_up_number >= b.follow_up_number ? a : b))
  const now = (input.now ?? new Date()).getTime()
  const elapsed = now - new Date(last.sent_at as string).getTime()
  if (elapsed < FOLLOWUP_AFTER_DAYS * DAY_MS) return { action: 'none' } // too soon

  if (last.follow_up_number >= MAX_FOLLOWUPS) return { action: 'close' }
  return { action: 'followup', number: last.follow_up_number + 1 }
}
