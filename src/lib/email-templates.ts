import { formatDateHeading } from '@/lib/date'

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// Names are typed by users, so they must never reach the email as raw HTML.
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])
}

function wrapper(bodyHtml: string): string {
  return `
    <div style="font-family: 'Instrument Sans', Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1f1b16;">
      <h2 style="margin-bottom: 4px;">GradSnap</h2>
      ${bodyHtml}
    </div>
  `
}

function sessionTime(date: string, startTime: string): string {
  return `${formatDateHeading(date)} at ${startTime.slice(0, 5)}`
}

export function newBookingRequestEmail(input: {
  photographerName: string
  clientName: string
  date: string
  startTime: string
  depositAmount: number
}): { subject: string; html: string } {
  return {
    subject: 'New booking request',
    html: wrapper(`
      <p>Hi ${escapeHtml(input.photographerName)},</p>
      <p><strong>${escapeHtml(input.clientName)}</strong> just booked a session with you on
      <strong>${sessionTime(input.date, input.startTime)}</strong> and paid a
      $${input.depositAmount.toFixed(2)} deposit.</p>
      <p>Confirm or cancel it from your GradSnap bookings dashboard.</p>
    `),
  }
}

export function bookingConfirmedEmail(input: {
  clientName: string
  photographerName: string
  date: string
  startTime: string
  contactUrl?: string
}): { subject: string; html: string; text: string } {
  const when = `${sessionTime(input.date, input.startTime)} (New York time)`
  return {
    subject: 'Your session is confirmed',
    html: wrapper(`
      <p>Hi ${escapeHtml(input.clientName)},</p>
      <p><strong>${escapeHtml(input.photographerName)}</strong> confirmed your session on
      <strong>${escapeHtml(when)}</strong>.</p>
      <p>See you then.</p>
      ${input.contactUrl ? contactLine(input.contactUrl) : ''}
    `),
    text: [
      `Hi ${input.clientName},`,
      `${input.photographerName} confirmed your session on ${when}.`,
      'See you then.',
      ...(input.contactUrl ? [`Questions? ${input.contactUrl}`] : []),
    ].join('\n\n'),
  }
}

function contactLine(contactUrl: string): string {
  return `<p style="font-size: 13px; color: #675e53;">Questions? <a href="${escapeHtml(contactUrl)}">Contact GradSnap</a>.</p>`
}

// Preserves the photographer's own line breaks without trusting them as HTML.
function multiline(text: string): string {
  return escapeHtml(text).replace(/\r?\n/g, '<br />')
}

// Sent to the client right after book_slot() succeeds (free pilot: the
// client pays the photographer directly).
export function bookingRequestedClientEmail(input: {
  clientName: string
  photographerName: string
  date: string
  startTime: string
  endTime: string
  priceLabel: string | null
  paymentTerms: string | null
  contactUrl: string
}): { subject: string; html: string; text: string } {
  const when = `${sessionTime(input.date, input.startTime)}-${input.endTime.slice(0, 5)} (New York time)`
  const price = input.priceLabel ?? 'Agreed with the photographer'
  const terms = input.paymentTerms?.trim() || null
  return {
    subject: `Booking request sent to ${input.photographerName.replace(/[\r\n]+/g, ' ')}`,
    html: wrapper(`
      <p>Hi ${escapeHtml(input.clientName)},</p>
      <p>Your booking request is in. <strong>${escapeHtml(input.photographerName)}</strong> will confirm it soon.</p>
      <p><strong>When:</strong> ${escapeHtml(when)}<br />
      <strong>Price:</strong> ${escapeHtml(price)} (as listed by the photographer)</p>
      <p>GradSnap is free during our launch pilot. You pay your photographer directly.</p>
      ${terms ? `<p><strong>Payment and cancellation terms (set by the photographer):</strong><br />${multiline(terms)}</p>` : ''}
      ${contactLine(input.contactUrl)}
    `),
    text: [
      `Hi ${input.clientName},`,
      `Your booking request is in. ${input.photographerName} will confirm it soon.`,
      `When: ${when}\nPrice: ${price} (as listed by the photographer)`,
      'GradSnap is free during our launch pilot. You pay your photographer directly.',
      ...(terms ? [`Payment and cancellation terms (set by the photographer):\n${terms}`] : []),
      `Questions? ${input.contactUrl}`,
    ].join('\n\n'),
  }
}

// Sent to the photographer when a client books one of their slots.
export function bookingRequestedPhotographerEmail(input: {
  photographerName: string
  clientName: string
  date: string
  startTime: string
  endTime: string
  bookingsUrl: string
}): { subject: string; html: string; text: string } {
  const when = `${sessionTime(input.date, input.startTime)}-${input.endTime.slice(0, 5)} (New York time)`
  return {
    subject: 'New booking request on GradSnap',
    html: wrapper(`
      <p>Hi ${escapeHtml(input.photographerName)},</p>
      <p><strong>${escapeHtml(input.clientName)}</strong> requested a session on
      <strong>${escapeHtml(when)}</strong>.</p>
      <p><a href="${escapeHtml(input.bookingsUrl)}">Confirm or decline it in your bookings</a>.</p>
    `),
    text: [
      `Hi ${input.photographerName},`,
      `${input.clientName} requested a session on ${when}.`,
      `Confirm or decline it: ${input.bookingsUrl}`,
    ].join('\n\n'),
  }
}

export function sessionCompletedBalanceEmail(input: {
  clientName: string
  photographerName: string
  balanceAmount: number
  paymentLinkUrl: string
}): { subject: string; html: string } {
  return {
    subject: 'Your session is complete — balance due',
    html: wrapper(`
      <p>Hi ${escapeHtml(input.clientName)},</p>
      <p>${escapeHtml(input.photographerName)} marked your session as complete. The remaining
      balance of <strong>$${input.balanceAmount.toFixed(2)}</strong> is now due.</p>
      <p><a href="${escapeHtml(input.paymentLinkUrl)}">Pay the remaining balance</a></p>
    `),
  }
}

export function balanceReceivedEmail(input: {
  photographerName: string
  clientName: string
  balanceAmount: number
}): { subject: string; html: string } {
  return {
    subject: 'Balance received',
    html: wrapper(`
      <p>Hi ${escapeHtml(input.photographerName)},</p>
      <p><strong>${escapeHtml(input.clientName)}</strong> just paid the remaining
      $${input.balanceAmount.toFixed(2)} balance. This booking is now fully paid.</p>
    `),
  }
}

export function bookingCancelledRefundedEmail(input: {
  clientName: string
  photographerName: string
  depositAmount: number
}): { subject: string; html: string } {
  return {
    subject: 'Booking cancelled — deposit refunded',
    html: wrapper(`
      <p>Hi ${escapeHtml(input.clientName)},</p>
      <p>${escapeHtml(input.photographerName)} cancelled your booking. Your
      $${input.depositAmount.toFixed(2)} deposit has been refunded in full and
      should appear on your statement in a few business days.</p>
    `),
  }
}

// Chat notification. Never includes the message itself, only who wrote.
export function newMessageEmail(input: {
  recipientName: string
  senderName: string
  link: string
}): { subject: string; html: string; text: string } {
  const sender = input.senderName.replace(/[\r\n]+/g, ' ')
  const senderHtml = escapeHtml(sender)
  const why = `You're getting this because ${sender} messaged you in your GradSnap inbox.`
  return {
    subject: `${sender} sent you a message on GradSnap`,
    html: `
      <div style="font-family: 'Instrument Sans', Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #1f1b16;">
        <p style="margin: 0 0 24px; font-size: 20px; font-weight: 600;">GradSnap</p>
        <p style="margin: 0 0 12px; font-size: 16px;">Hi ${escapeHtml(input.recipientName)},</p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 1.5;">
          ${senderHtml} sent you a new message on GradSnap. Don&#39;t leave them waiting &mdash; reply from your inbox.
        </p>
        <a href="${escapeHtml(input.link)}" style="display: inline-block; padding: 12px 24px; border-radius: 10px; background: #9b3a24; color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none;">View message</a>
        <p style="margin: 32px 0 0; font-size: 12px; line-height: 1.5; color: #675e53;">
          This is an automated message, please don&#39;t reply to this email.<br />
          ${escapeHtml(why)}
        </p>
      </div>
    `,
    text: [
      'GradSnap',
      '',
      `Hi ${input.recipientName},`,
      '',
      `${sender} sent you a new message on GradSnap. Don't leave them waiting — reply from your inbox.`,
      '',
      `View message: ${input.link}`,
      '',
      "This is an automated message, please don't reply to this email.",
      why,
    ].join('\n'),
  }
}

// 48 hours before and on the day of a confirmed session (cron, idempotent).
export type ReminderKind = 'reminder_7d' | 'reminder_72h' | 'reminder_24h' | 'reminder_48h' | 'reminder_day'

const REMINDER_LEAD: Record<ReminderKind, string> = {
  reminder_7d: 'Your session is in one week',
  reminder_72h: 'Your session is in three days',
  reminder_24h: 'Your session is tomorrow',
  reminder_48h: 'Your session is in two days',
  reminder_day: 'Today is your session',
}

// Sent to either party (addressed to recipientName, naming the other party).
export function sessionReminderEmail(input: {
  recipientName: string
  otherPartyName: string
  date: string
  startTime: string
  kind: ReminderKind
  dashboardUrl: string
}): { subject: string; html: string; text: string } {
  const when = `${sessionTime(input.date, input.startTime)} (New York time)`
  const lead = REMINDER_LEAD[input.kind]
  const other = input.otherPartyName.replace(/[\r\n]+/g, ' ')
  return {
    subject: `${lead} with ${other}`,
    html: wrapper(`
      <p>Hi ${escapeHtml(input.recipientName)},</p>
      <p>${escapeHtml(lead)} with <strong>${escapeHtml(other)}</strong>:
      <strong>${escapeHtml(when)}</strong>.</p>
      <p><a href="${escapeHtml(input.dashboardUrl)}">See the booking and send a message</a>.</p>
    `),
    text: [
      `Hi ${input.recipientName},`,
      `${lead} with ${other}: ${when}.`,
      `See the booking: ${input.dashboardUrl}`,
    ].join('\n\n'),
  }
}

// Sent to the photographer 14 days out: one tap confirms they'll be there.
export function reconfirmRequestEmail(input: {
  photographerName: string
  clientName: string
  date: string
  startTime: string
  reconfirmUrl: string
}): { subject: string; html: string; text: string } {
  const when = `${sessionTime(input.date, input.startTime)} (New York time)`
  const client = input.clientName.replace(/[\r\n]+/g, ' ')
  return {
    subject: `Please reconfirm your session with ${client}`,
    html: wrapper(`
      <p>Hi ${escapeHtml(input.photographerName)},</p>
      <p>Your session with <strong>${escapeHtml(client)}</strong> is in two weeks:
      <strong>${escapeHtml(when)}</strong>.</p>
      <p>Please let us know you'll be there.</p>
      <p><a href="${escapeHtml(input.reconfirmUrl)}">Reconfirm this session</a></p>
    `),
    text: [
      `Hi ${input.photographerName},`,
      `Your session with ${client} is in two weeks: ${when}.`,
      `Please reconfirm you'll be there: ${input.reconfirmUrl}`,
    ].join('\n\n'),
  }
}

// Sent to admins when a photographer hasn't reconfirmed 48h after the reminder.
// No auto-cancel — this is a heads-up to follow up manually.
export function reconfirmUnansweredAdminEmail(input: {
  photographerName: string
  clientName: string
  date: string
  startTime: string
  bookingId: string
}): { subject: string; html: string; text: string } {
  const when = `${sessionTime(input.date, input.startTime)} (New York time)`
  const photographer = input.photographerName.replace(/[\r\n]+/g, ' ')
  const client = input.clientName.replace(/[\r\n]+/g, ' ')
  return {
    subject: `No reconfirm from ${photographer} — follow up`,
    html: wrapper(`
      <p><strong>${escapeHtml(photographer)}</strong> has not reconfirmed a session 48 hours after the reminder.</p>
      <p>Client: <strong>${escapeHtml(client)}</strong><br>
      Session: <strong>${escapeHtml(when)}</strong><br>
      Booking: <code>${escapeHtml(input.bookingId)}</code></p>
      <p>The booking was not cancelled. Follow up with the photographer.</p>
    `),
    text: [
      `${photographer} has not reconfirmed a session 48h after the reminder.`,
      `Client: ${client}`,
      `Session: ${when}`,
      `Booking: ${input.bookingId}`,
      `The booking was not cancelled. Follow up with the photographer.`,
    ].join('\n'),
  }
}

// Welcome email for a new /waitlist signup. No prices, no "free": we only tell
// them they're on the list. Every send carries an unsubscribe link.
export function waitlistWelcomeEmail(input: {
  unsubscribeUrl: string
}): { subject: string; html: string; text: string } {
  const unsub = escapeHtml(input.unsubscribeUrl)
  return {
    subject: "You're on the GradSnap waitlist",
    html: wrapper(`
      <p>Thanks for joining the GradSnap waitlist.</p>
      <p>We're building a simpler way to book a graduation photographer. We'll email
      you when it's ready to use where you are — nothing else.</p>
      <p style="font-size: 13px; color: #675e53;">
        You're getting this because you joined the GradSnap waitlist.
        <a href="${unsub}">Unsubscribe</a> anytime.
      </p>
    `),
    text: [
      'Thanks for joining the GradSnap waitlist.',
      "We're building a simpler way to book a graduation photographer. We'll email you when it's ready to use where you are — nothing else.",
      `Unsubscribe anytime: ${input.unsubscribeUrl}`,
    ].join('\n\n'),
  }
}
