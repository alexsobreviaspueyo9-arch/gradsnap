import { describe, it, expect } from 'vitest'
import {
  bookingCreatedNotification,
  adminMessageNotification,
  bookingAutoMessage,
} from './templates'

describe('bookingCreatedNotification', () => {
  it('builds the photographer notification', () => {
    const n = bookingCreatedNotification({
      clientName: 'Maya Chen',
      whenLabel: 'Sat, Mar 28 at 3:00 PM',
      place: 'The Drillfield',
      conversationHref: '/photographer/messages?conversation=abc',
    })
    expect(n.title).toBe('New session booked')
    expect(n.body).toBe(
      'Maya Chen booked Sat, Mar 28 at 3:00 PM at The Drillfield. Message them to finalize the details.',
    )
    expect(n.link).toBe('/photographer/messages?conversation=abc')
  })
})

describe('adminMessageNotification', () => {
  it('passes admin title/body through and defaults link to null', () => {
    expect(adminMessageNotification({ title: 'Heads up', body: 'Read the new terms.' })).toEqual({
      title: 'Heads up',
      body: 'Read the new terms.',
      link: null,
    })
  })
})

describe('bookingAutoMessage', () => {
  it('builds the client auto-message', () => {
    expect(
      bookingAutoMessage({
        photographerFirstName: 'Alex',
        whenLabel: 'Sat, Mar 28 at 3:00 PM',
        place: 'The Drillfield',
      }),
    ).toBe(
      'Hi Alex! I just booked a photography session with you for Sat, Mar 28 at 3:00 PM at The Drillfield. Looking forward to it!',
    )
  })
})
