import { describe, it, expect } from 'vitest'
import { withPrefDefaults, DEFAULT_NOTIFICATION_PREFS } from './notification-prefs'

describe('withPrefDefaults', () => {
  it('defaults every channel to on when no row exists', () => {
    expect(withPrefDefaults(null)).toEqual({
      email_new_booking: true,
      email_new_message: true,
      email_reminders: true,
      email_announcements: true,
    })
    expect(DEFAULT_NOTIFICATION_PREFS.email_new_message).toBe(true)
  })

  it('fills only the missing fields and keeps explicit values', () => {
    expect(withPrefDefaults({ email_new_message: false, email_reminders: null })).toEqual({
      email_new_booking: true,
      email_new_message: false,
      email_reminders: true,
      email_announcements: true,
    })
  })
})
