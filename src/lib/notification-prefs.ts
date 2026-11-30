// Email notification preferences default to ON when no row exists yet.
export const DEFAULT_NOTIFICATION_PREFS = {
  email_new_booking: true,
  email_announcements: true,
} as const

export type NotificationPrefs = { email_new_booking: boolean; email_announcements: boolean }

export function withPrefDefaults(
  row: { email_new_booking?: boolean | null; email_announcements?: boolean | null } | null,
): NotificationPrefs {
  return {
    email_new_booking: row?.email_new_booking ?? DEFAULT_NOTIFICATION_PREFS.email_new_booking,
    email_announcements: row?.email_announcements ?? DEFAULT_NOTIFICATION_PREFS.email_announcements,
  }
}
