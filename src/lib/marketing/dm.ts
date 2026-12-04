// Pure decision + validation helpers for comment-to-DM automation. No DB, no
// network — unit-tested directly and reused by the webhook and the admin UI.

import { FORBIDDEN_PATTERNS } from './facts'

// Whole-word, case-insensitive keyword match. Unicode-aware boundaries so the
// keyword isn't flanked by another letter/number ("WAITLIST" matches "waitlist!"
// but not "waitlisted"). Emoji and punctuation around the word are fine.
export function matchesKeyword(commentText: string, keyword: string): boolean {
  const kw = keyword.trim()
  if (!kw || !commentText) return false
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu')
  return re.test(commentText)
}

export type DmDecision = 'send' | 'skip_no_match' | 'skip_duplicate' | 'skip_killed' | 'capped'

// Single decision for one comment. Order matters: a duplicate is never re-sent,
// a kill switch stops everything, the daily cap is the last gate before sending.
export function decideDm(input: {
  matched: boolean
  alreadyLogged: boolean
  killSwitch: boolean
  sentToday: number
  dailyCap: number
}): DmDecision {
  if (!input.matched) return 'skip_no_match'
  if (input.alreadyLogged) return 'skip_duplicate'
  if (input.killSwitch) return 'skip_killed'
  if (input.sentToday >= input.dailyCap) return 'capped'
  return 'send'
}

export type DmValidation = { ok: boolean; reasons: string[] }

// A stored DM/public-reply must clear the same forbidden-claim guardrails as a
// post (no "free", no invented numbers, no fake claims/urgency, etc.) and stay
// within Instagram's message length. Text-only, so the post asset rule does not
// apply. The {waitlist_url} placeholder is allowed (substituted at send time).
export function validateDmText(text: string): DmValidation {
  const reasons: string[] = []
  const t = (text ?? '').trim()
  if (!t) reasons.push('empty')
  if (t.length > 900) reasons.push('too_long') // Instagram message cap ~1000
  for (const { tag, re } of FORBIDDEN_PATTERNS) {
    if (re.test(t)) reasons.push(`forbidden:${tag}`)
  }
  return { ok: reasons.length === 0, reasons }
}

// Fill {waitlist_url} with the configured URL. The only substitution allowed —
// no personalization from the commenter's profile.
export function renderDmText(text: string, waitlistUrl: string | undefined): string {
  return text.replaceAll('{waitlist_url}', waitlistUrl ?? '')
}

// Kill switch via env: DM_KILL_SWITCH set to a truthy on-ish value. The DB
// `ig_account.paused` flag is OR-ed with this by the caller.
export function isKillSwitchEnv(): boolean {
  const v = (process.env.DM_KILL_SWITCH ?? '').trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'on' || v === 'yes'
}
