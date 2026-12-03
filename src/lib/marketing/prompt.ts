// Prompt assembly for generateCalendar. The system block is static (cacheable);
// the user block carries the per-call variables (audience, formulas, date).

import { FACTS, KEY_DATES } from './facts'
import type { AudienceBrief } from './audiences'
import type { MarketingFormula } from './types'

export const MARKETING_SYSTEM = [
  'You are a careful social-media planner for GradSnap, a small early-stage startup.',
  'You draft a content calendar. You NEVER publish or send anything.',
  '',
  'FACTS you may rely on (do not invent anything beyond these):',
  `- ${FACTS.whatItIs}`,
  `- ${FACTS.timing}`,
  `- ${FACTS.pricing}`,
  '',
  'HARD RULES — never do any of these:',
  ...FACTS.forbidden.map((f) => `- ${f}`),
  '',
  'OUTPUT: return ONLY a JSON object of the shape {"posts": [ ... ]}. No prose, no code fences.',
  'Each post has: channel ("instagram"|"tiktok"|"email"), format ("reel"|"carousel"|"story"|"post"|"email"),',
  'week (1-based int), scheduled_for ("YYYY-MM-DD" or null), formula_name (exact active-formula name or null),',
  'caption, hashtags (array; MAX 5 for instagram), script (null unless a reel/video), shot_list (null unless visual),',
  'target_note (e.g. "chapter president", or null), asset_note (what image or footage is needed, when any is referenced).',
  '',
  'Every reel must use exactly one of the active formulas, be original (do not copy a formula\'s wording),',
  'and include a shot_list. When real people appear on camera, add a one-line on-camera consent reminder to the shot_list.',
  'Any post that references an image or footage must set asset_note.',
].join('\n')

export function buildCalendarUserPrompt(input: {
  audienceLabel: string
  brief: AudienceBrief
  formulas: MarketingFormula[]
  weeks: number
  today: string
}): string {
  const formulaLines = input.formulas.map(
    (f) => `- "${f.name}" (${f.hook_type}; ${f.duration_s ?? '?'}s; for ${f.audiences.join(', ') || 'any'})`
  )
  return [
    `Audience: ${input.audienceLabel}. Tone: ${input.brief.tone}.`,
    `Brief: ${input.brief.brief}`,
    `Call to action: ${input.brief.cta}`,
    `Use these channels: ${input.brief.channels.join(', ')}. Formats: ${input.brief.formats.join(', ')}.`,
    `Plan ${input.weeks} weeks, ${input.brief.perWeek[0]}-${input.brief.perWeek[1]} pieces per week.`,
    '',
    'Active formulas (reels must use one of these by exact name):',
    ...(formulaLines.length ? formulaLines : ['- (none active)']),
    '',
    `Today is ${input.today}.`,
    `Align the calendar with these dates: bookings planned to open ${KEY_DATES.bookingsOpen} (say "planned"),`,
    `a reminder push around ${KEY_DATES.aprilPush}, and ceremonies ${KEY_DATES.ceremonyStart} to ${KEY_DATES.ceremonyEnd}`,
    `(University Commencement ${KEY_DATES.commencement}). Before bookings open, drive to the waitlist; after, drive to booking.`,
    'Spread scheduled_for dates sensibly across the weeks starting from today.',
  ].join('\n')
}

// The model is asked for raw JSON, but strip code fences / stray prose just in case.
export function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced ? fenced[1] : text
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  return start >= 0 && end > start ? body.slice(start, end + 1) : body
}
