// Email notification preferences default to ON when no row exists yet. In-app
// notifications are always on; transactional emails (security, payout, account)
// are not toggleable and ignore these.
export const DEFAULT_NOTIFICATION_PREFS = {
  email_new_booking: true,
  email_new_message: true,
  email_reminders: true,
  email_announcements: true,
} as const

export type NotificationPrefs = {
  email_new_booking: boolean
  email_new_message: boolean
  email_reminders: boolean
  email_announcements: boolean
}

type PrefRow = Partial<Record<keyof NotificationPrefs, boolean | null>> | null

export function withPrefDefaults(row: PrefRow): NotificationPrefs {
  return {
    email_new_booking: row?.email_new_booking ?? DEFAULT_NOTIFICATION_PREFS.email_new_booking,
    email_new_message: row?.email_new_message ?? DEFAULT_NOTIFICATION_PREFS.email_new_message,
    email_reminders: row?.email_reminders ?? DEFAULT_NOTIFICATION_PREFS.email_reminders,
    email_announcements: row?.email_announcements ?? DEFAULT_NOTIFICATION_PREFS.email_announcements,
  }
}
