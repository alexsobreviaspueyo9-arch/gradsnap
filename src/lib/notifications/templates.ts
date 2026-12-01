// Notification + auto-message copy. The renderer only needs type/title/body/link
// from a row, so admin-sent notifications work with zero code changes; these
// templates are for the notifications the app creates itself. The booking
// trigger in SQL mirrors `bookingCreatedNotification` and `bookingAutoMessage`
// — keep the wording in sync.

export type NotificationType =
  | 'booking_created'
  | 'admin_message'
  | 'delivery_ready'
  | 'delivery_approved'
  | 'delivery_issue'
  | 'delivery_reminder'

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

// Delivery notifications. The submit/approve/report RPCs create the first three
// in SQL (mirror this wording); the cron creates the reminder with these.
export function deliveryReadyNotification(p: {
  photographerName: string
  reviewHref: string
}): RenderedNotification {
  return {
    title: 'Your photos are ready',
    body: `Your photos from ${p.photographerName} are ready. You have 48 hours to review them.`,
    link: p.reviewHref,
  }
}

export function deliveryApprovedNotification(p: {
  clientName: string
  sessionHref: string
}): RenderedNotification {
  return { title: 'Photos approved', body: `${p.clientName} approved your photos.`, link: p.sessionHref }
}

export function deliveryIssueNotification(p: {
  clientName: string
  sessionHref: string
}): RenderedNotification {
  return {
    title: 'A problem was reported',
    body: `${p.clientName} reported a problem with your photos. Open the session to see their note.`,
    link: p.sessionHref,
  }
}

export function deliveryReminderNotification(p: {
  clientName: string
  sessionHref: string
}): RenderedNotification {
  return {
    title: 'Upload your photos',
    body: `Don't forget to upload the photos from your session with ${p.clientName}.`,
    link: p.sessionHref,
  }
}

// First chat message, sent from the client when they book.
export function bookingAutoMessage(params: {
  photographerFirstName: string
  whenLabel: string
  place: string
}): string {
  return `Hi ${params.photographerFirstName}! I just booked a photography session with you for ${params.whenLabel} at ${params.place}. Looking forward to it!`
}
