// Pure decisions for the auto-approve / reminder cron, so they can be tested
// without a database.

const DAY_MS = 86_400_000

export function isPastReviewDeadline(reviewDeadline: string | null, now: Date): boolean {
  return reviewDeadline != null && new Date(reviewDeadline).getTime() <= now.getTime()
}

// A submitted delivery whose 48h review window has passed gets auto-approved.
export function shouldAutoApprove(status: string, reviewDeadline: string | null, now: Date): boolean {
  return status === 'submitted' && isPastReviewDeadline(reviewDeadline, now)
}

// An awaiting_photos delivery whose session ended more than `days` ago, and that
// hasn't been reminded yet (idempotent), gets one reminder.
export function needsReminder(
  status: string,
  sessionEndISO: string,
  now: Date,
  alreadyReminded: boolean,
  days = 3,
): boolean {
  if (status !== 'awaiting_photos' || alreadyReminded || !sessionEndISO) return false
  return now.getTime() - new Date(sessionEndISO).getTime() >= days * DAY_MS
}
