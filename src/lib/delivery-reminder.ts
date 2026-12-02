// Mirrors the stage logic in send_delivery_reminders() (20261211). Kept pure so
// the "run twice = one notification" and "stops after submit" rules are testable.
export const FOLLOWUP_AFTER_MS = 24 * 60 * 60 * 1000

export type ReminderStage = 'first' | 'followup' | null

export function reminderStageDue(input: {
  sessionEnded: boolean
  delivered: boolean // delivery submitted/approved (any state that stops reminders)
  cancelled: boolean
  firstSentAt: Date | null
  followupSent: boolean
  now?: Date
}): ReminderStage {
  const now = input.now ?? new Date()
  // Stop once the photos are in, the booking is gone, or the session isn't over.
  if (!input.sessionEnded || input.delivered || input.cancelled) return null
  if (!input.firstSentAt) return 'first'
  if (!input.followupSent && now.getTime() - input.firstSentAt.getTime() >= FOLLOWUP_AFTER_MS) {
    return 'followup'
  }
  return null // already reminded for this stage → idempotent, no duplicate
}
