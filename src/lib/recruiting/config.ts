// Env-backed identity for outreach drafts (section 3). The physical address is
// required in email footers; both come from env so they're never hardcoded.
import { SITE_URL } from '@/lib/site'
import type { DraftChannel, DraftConfig } from '@/lib/recruiting/messages'

export function draftConfig(channel: DraftChannel): DraftConfig {
  return {
    senderName: process.env.RECRUITING_SENDER_NAME || 'The GradSnap team',
    senderAddress: process.env.RECRUITING_SENDER_ADDRESS || 'Blacksburg, VA',
    signupLink: `${SITE_URL}/fotografos?src=${channel === 'instagram' ? 'instagram' : 'email'}`,
  }
}
