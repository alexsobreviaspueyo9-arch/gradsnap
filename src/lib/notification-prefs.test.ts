import { describe, it, expect } from 'vitest'
import { withPrefDefaults, DEFAULT_NOTIFICATION_PREFS } from './notification-prefs'

describe('withPrefDefaults', () => {
  it('defaults both prefs to on when no row exists', () => {
    expect(withPrefDefaults(null)).toEqual({ email_new_booking: true, email_announcements: true })
    expect(DEFAULT_NOTIFICATION_PREFS).toEqual({ email_new_booking: true, email_announcements: true })
  })

  it('fills only the missing fields', () => {
    expect(withPrefDefaults({ email_new_booking: false })).toEqual({
      email_new_booking: false,
      email_announcements: true,
    })
    expect(withPrefDefaults({ email_announcements: null })).toEqual({
      email_new_booking: true,
      email_announcements: true,
    })
  })

  it('keeps explicit values', () => {
    expect(withPrefDefaults({ email_new_booking: false, email_announcements: false })).toEqual({
      email_new_booking: false,
      email_announcements: false,
    })
  })
})
