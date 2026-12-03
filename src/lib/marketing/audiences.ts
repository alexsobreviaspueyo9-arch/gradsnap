// Per-audience briefs that steer generation. Pure data. The agent NEVER
// auto-contacts anyone: email formats are copy for a human to send.

import type { MarketingAudience, MarketingChannel, MarketingFormat } from '@/types/database'

export type AudienceBrief = {
  label: string
  cta: string
  channels: MarketingChannel[]
  formats: MarketingFormat[]
  perWeek: [number, number] // [min, max] pieces per week
  tone: string
  brief: string
}

export const AUDIENCE_BRIEFS: Record<MarketingAudience, AudienceBrief> = {
  seniors: {
    label: 'Seniors',
    cta: 'Join the waitlist now; book after February 22, 2027.',
    channels: ['instagram', 'tiktok'],
    formats: ['reel', 'carousel', 'story'],
    perWeek: [3, 4],
    tone: 'funny, warm and honest',
    brief:
      'Graduating students. Street-interview reels, a countdown to commencement, a campus photo-spot guide and an app demo. Drive to the waitlist before February 22, then booking after it opens.',
  },
  sororities: {
    label: 'Sororities',
    cta: 'One chapter code and a one-page offer a chapter can share.',
    channels: ['instagram', 'email'],
    formats: ['post', 'email'],
    perWeek: [1, 2],
    tone: 'organized and friendly',
    brief:
      'Sorority chapters wanting a group session at one spot. Offer a single chapter code and a one-page summary. Email formats are copy for a human to send to a chapter contact.',
  },
  parents: {
    label: 'Parents',
    cta: 'Point to the parents page; send the April reminder when it is time.',
    channels: ['email', 'instagram'],
    formats: ['email', 'post'],
    perWeek: [1, 2],
    tone: 'reassuring and practical',
    brief:
      'Parents of graduating students. A parents page and an April reminder email in Facebook-style copy. Email formats are copy for a human to send; never auto-send.',
  },
  orgs: {
    label: 'Organizations',
    cta: 'Offer a uniform group photo at an emblematic campus spot.',
    channels: ['email', 'instagram'],
    formats: ['email', 'post'],
    perWeek: [1, 2],
    tone: 'straightforward and respectful',
    brief:
      'Student organizations and clubs wanting a uniform group photo at an emblematic spot. Email text for a human to send to an org contact.',
  },
}
