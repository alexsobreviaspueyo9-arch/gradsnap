import { describe, expect, it } from 'vitest'
import { FORBIDDEN_PATTERNS } from './facts'
import { AI_UPLOAD_LABEL, validatePost } from './posts'
// The data/**/*.json PostToolUse hook mirrors the rules in a dependency-free
// .mjs. This test fails if the mirror drifts from the source of truth.
import * as hook from '../../../scripts/validate-post.mjs'

describe('validate-post.mjs mirrors the source rules', () => {
  it('has the same forbidden patterns (tags + regex source + flags)', () => {
    expect(hook.FORBIDDEN_PATTERNS.map((p: { tag: string }) => p.tag)).toEqual(FORBIDDEN_PATTERNS.map((p) => p.tag))
    FORBIDDEN_PATTERNS.forEach((p, i) => {
      expect(hook.FORBIDDEN_PATTERNS[i].re.source).toBe(p.re.source)
      expect(hook.FORBIDDEN_PATTERNS[i].re.flags).toBe(p.re.flags)
    })
  })

  it('uses the same AI upload label', () => {
    expect(hook.AI_UPLOAD_LABEL).toBe(AI_UPLOAD_LABEL)
  })

  it('agrees with the source validatePost on sample posts', () => {
    const base = {
      channel: 'instagram' as const,
      format: 'post' as const,
      caption: 'Graduation photos in Blacksburg.',
      hashtags: ['#grad'],
      asset_note: 'Campus photo',
    }
    const cases = [
      base,
      { ...base, caption: 'Book a free session' },
      { ...base, ai_generated: true, asset_note: 'AI arch' },
      { ...base, ai_generated: true, asset_note: `AI arch. ${AI_UPLOAD_LABEL}.` },
      { ...base, hashtags: ['#a', '#b', '#c', '#d', '#e', '#f'] },
    ]
    for (const post of cases) {
      expect(hook.validatePost(post).ok).toBe(validatePost(post).ok)
    }
  })
})
