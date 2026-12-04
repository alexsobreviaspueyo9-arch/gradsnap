// Canonical public origin, used for metadata, robots and sitemap.
export const SITE_URL = (
  process.env.APP_URL ?? 'https://www.gradsnap.app'
).replace(/\/$/, '')

export const SITE_NAME = 'GradSnap'
export const SITE_TITLE = 'GradSnap — Book your graduation photographer'
export const SITE_DESCRIPTION =
  'Connect with professional photographers for your graduation session.'

export const CONTACT_PATH = '/contact'
export const CREDITS_PATH = '/credits'
export const ACCESSIBILITY_PATH = '/accessibility'
export const CONTACT_EMAIL = 'hola@gradsnap.app'

// Fee and cancellation pages (shown only when PAYMENTS_ENABLED=true).
export const FEES_PATH = '/tarifas'
export const CANCELLATION_POLICY_PATH = '/politica-de-cancelacion'

// TODO(owner): the waitlist isn't built yet; point this at it when it exists.
export const WAITLIST_PATH = '/register?role=client'
