// Notification + auto-message copy. The renderer only needs type/title/body/link
// from a row, so admin-sent notifications work with zero code changes; these
// templates are for the notifications the app creates itself. The booking
// trigger in SQL mirrors `bookingCreatedNotification` and `bookingAutoMessage`
// — keep the wording in sync.

export type NotificationType = 'booking_created' | 'admin_message'

export type RenderedNotification = { title: string; body: string; link: string | null }

export function bookingCreatedNotification(params: {
  clientName: string
  whenLabel: string // e.g. "Sat, Mar 28 at 3:00 PM"
  place: string
  conversationHref: string
}): RenderedNotification {
  return {
    title: 'New session booked',
    body: `${params.clientName} booked ${params.whenLabel} at ${params.place}. Message them to finalize the details.`,
    link: params.conversationHref,
  }
}

// Admin notifications carry their own title/body; this is just a typed passthrough.
export function adminMessageNotification(params: {
  title: string
  body: string
  link?: string | null
}): RenderedNotification {
  return { title: params.title, body: params.body, link: params.link ?? null }
}

// First chat message, sent from the client when they book.
export function bookingAutoMessage(params: {
  photographerFirstName: string
  whenLabel: string
  place: string
}): string {
  return `Hi ${params.photographerFirstName}! I just booked a photography session with you for ${params.whenLabel} at ${params.place}. Looking forward to it!`
}
