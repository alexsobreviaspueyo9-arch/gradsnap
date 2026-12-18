#!/usr/bin/env node
// PostToolUse hook: when a write touches data/**/*.json, re-run the marketing
// post rules and BLOCK (exit 2) if any post fails. Standalone + dependency-free
// so the hook is fast and needs no TS build.
//
// These rules MIRROR src/lib/marketing/{facts,posts}.ts. The guard test
// src/lib/marketing/validate-post-hook.test.ts fails `pnpm test` if they drift,
// so the single source of truth stays enforced.

import { readFileSync } from 'node:fs'
import { sep } from 'node:path'

// --- mirrored rules (keep in sync; guard test enforces it) -------------------
export const FORBIDDEN_PATTERNS = [
  { tag: 'free', re: /\bfree\b/i },
  { tag: 'testimonial', re: /\b(?:reviews? say|our (?:students|clients) say|testimonial|rated \d|\d+\s*stars?|loved by)\b/i },
  { tag: 'social_proof', re: /\b(?:join \d+|trusted by|everyone'?s using|thousands of|hundreds of|most (?:students|seniors) (?:are|use))\b/i },
  { tag: 'demand_numbers', re: /\b\d+\s*(?:\+\s*)?(?:students|seniors|grads|graduates|bookings|sessions|clients|photographers)\b/i },
  { tag: 'promise_results', re: /\b(?:guarantee[ds]?|you'?ll (?:get|book)|we'?ll (?:get|bring) you|fully booked|fill your calendar)\b/i },
  { tag: 'fake_urgency', re: /\b(?:act now|limited (?:spots|time|slots)|spots (?:are )?filling|only today|last chance|hurry)\b/i },
  { tag: 'vt_endorsement', re: /\b(?:official(?:ly)?|endorsed|sponsored|partnered) (?:by )?(?:virginia tech|vt|the university)\b|\bvirginia tech (?:approved|official)\b|\bHokies?\b/i },
  { tag: 'price', re: /\$\s?\d|\b\d+\s?(?:dollars|usd)\b/i },
  { tag: 'stat_claim', re: /\b\d+(?:\.\d+)?\s?%/ },
  { tag: 'vt_colors', re: /\b(?:maroon (?:and|&) orange|orange (?:and|&) maroon|chicago maroon|burnt orange)\b|#(?:861F41|E5751F|630031)\b/i },
]
export const VISUAL_REFERENCE = /\b(photo|image|footage|video|clip|b-roll|screenshot|screen recording|shot)\b/i
export const VISUAL_FORMATS = ['reel', 'carousel', 'story', 'post']
export const AI_UPLOAD_LABEL = 'Turn on AI label on upload'

export function validatePost(post) {
  const reasons = []
  const copy = [post.caption, post.script ?? '', post.shot_list ?? '', ...(post.hashtags ?? [])].join('\n')
  for (const { tag, re } of FORBIDDEN_PATTERNS) if (re.test(copy)) reasons.push(`forbidden:${tag}`)
  if (post.channel === 'instagram' && (post.hashtags?.length ?? 0) > 5) reasons.push('hashtags:over_5_instagram')
  const referencesAsset = VISUAL_FORMATS.includes(post.format) || VISUAL_REFERENCE.test(copy)
  if (referencesAsset && !(post.asset_note ?? '').trim()) reasons.push('missing:asset_note')
  if (post.ai_generated && !(post.asset_note ?? '').includes(AI_UPLOAD_LABEL)) reasons.push('ai:missing_upload_label')
  return { ok: reasons.length === 0, reasons }
}

// --- hook entrypoint ---------------------------------------------------------
function postsFrom(data) {
  const arr = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : null
  if (!arr) return null
  return arr.filter((p) => p && typeof p === 'object' && ('caption' in p || 'channel' in p))
}

async function readStdin() {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

async function main() {
  const raw = await readStdin().catch(() => '')
  let filePath
  try {
    filePath = JSON.parse(raw)?.tool_input?.file_path // hook payload on stdin
  } catch {
    return 0
  }
  if (typeof filePath !== 'string') return 0
  const norm = filePath.split(sep).join('/')
  if (!/\/data\/.*\.json$/i.test(norm)) return 0 // only guard data/**/*.json

  let posts
  try {
    posts = postsFrom(JSON.parse(readFileSync(filePath, 'utf8')))
  } catch {
    return 0 // unreadable or not JSON yet — don't block
  }
  if (!posts) return 0 // not a marketing-posts file

  const failures = []
  posts.forEach((post, i) => {
    const { ok, reasons } = validatePost(post)
    if (!ok) failures.push(`  post[${i}] (${post.channel ?? '?'}/${post.format ?? '?'}): ${reasons.join(', ')}`)
  })
  if (failures.length === 0) return 0

  process.stderr.write(`validatePost blocked ${norm}\n${failures.join('\n')}\nFix the copy/asset notes, then save again.\n`)
  return 2
}

// Run only when invoked directly, so the guard test can import the rules.
if (process.argv[1]?.endsWith('validate-post.mjs')) {
  main().then((code) => process.exit(code))
}
