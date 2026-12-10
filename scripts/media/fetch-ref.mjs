#!/usr/bin/env node
// fetch-ref: download ONE public reference video with yt-dlp to study its motion
// / formula (pacing, structure). Local only - never deployed to Vercel.
// No login, no cookies. Downloads auto-delete after 7 days: every run prunes
// refs/ entries older than 7 days first.
//
//   node scripts/media/fetch-ref.mjs <public-video-url>
//
// Rule: copy the formula, never the video. Do not re-upload what you download.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const REFS = join(dirname(fileURLToPath(import.meta.url)), 'refs')
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

function prune() {
  if (!existsSync(REFS)) return
  const now = Date.now()
  for (const name of readdirSync(REFS)) {
    const p = join(REFS, name)
    try {
      if (now - statSync(p).mtimeMs > MAX_AGE_MS) rmSync(p, { recursive: true, force: true })
    } catch {
      /* ignore a file we can't stat/remove; next run retries */
    }
  }
}

const url = process.argv[2]
if (!url || !/^https?:\/\//i.test(url)) {
  console.error('Usage: node scripts/media/fetch-ref.mjs <public-video-url>')
  process.exit(1)
}

prune()
const dest = join(REFS, String(Date.now()))
mkdirSync(dest, { recursive: true })

try {
  // --no-playlist: one video only. --no-cookies-from-browser: never touch the
  // user's browser sessions. No auth flags at all (public videos only).
  execFileSync(
    'yt-dlp',
    ['--no-config', '--no-playlist', '--no-cookies-from-browser', '-o', join(dest, '%(title).80s.%(ext)s'), url],
    { stdio: 'inherit' }
  )
} catch {
  console.error('\nyt-dlp failed or is not installed (github.com/yt-dlp/yt-dlp; put `yt-dlp` on PATH).')
  process.exit(2)
}

console.log(`\nSaved to ${dest}\nStudy the motion/formula only - never re-upload. Auto-deleted after 7 days.`)
