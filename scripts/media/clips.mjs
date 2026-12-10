#!/usr/bin/env node
// clips: turn long footage into short vertical clips, then emit a drafts.json you
// paste into /admin/marketing -> Import box to create reel drafts. Local only -
// never deployed to Vercel. Clips are YOUR OWN footage (not AI): ai_generated=false.
//
//   node scripts/media/clips.mjs <clips-dir | long-video> [--week N] [--out drafts.json]
//
// Clipping is done by AutoClip (github.com/zhouxiaoka/autoclip, local Ollama +
// Whisper). This wrapper does NOT bundle AutoClip. Two ways in:
//   * Pass a directory of clips AutoClip already produced -> they get mapped.
//   * Pass a long video AND set AUTOCLIP_CMD="python -m autoclip" (or your CLI);
//     it runs that on the video into a temp out-dir, then maps the results.
// Set AUTOCLIP_CMD to match your installed AutoClip version's invocation.

import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

const VIDEO_EXT = new Set(['.mp4', '.mov', '.webm', '.m4v'])
const args = process.argv.slice(2)
const input = args.find((a) => !a.startsWith('--'))
const week = Number((args.find((a) => a.startsWith('--week=')) ?? '--week=1').split('=')[1]) || 1
const outFile = (args.find((a) => a.startsWith('--out=')) ?? '--out=drafts.json').split('=')[1]

if (!input || !existsSync(input)) {
  console.error('Usage: node scripts/media/clips.mjs <clips-dir | long-video> [--week=N] [--out=drafts.json]')
  process.exit(1)
}

function findClips(dir) {
  return readdirSync(dir)
    .map((n) => join(dir, n))
    .filter((p) => VIDEO_EXT.has(extname(p).toLowerCase()))
}

let clipsDir
if (statSync(input).isDirectory()) {
  clipsDir = input
} else {
  const cmd = process.env.AUTOCLIP_CMD
  if (!cmd) {
    console.error(
      'Input is a video but AUTOCLIP_CMD is not set. Install AutoClip ' +
        '(github.com/zhouxiaoka/autoclip) and set AUTOCLIP_CMD, or pass a directory of clips.'
    )
    process.exit(2)
  }
  clipsDir = join(process.cwd(), `autoclip-out-${Date.now()}`)
  mkdirSync(clipsDir, { recursive: true })
  try {
    execSync(`${cmd} "${input}" -o "${clipsDir}"`, { stdio: 'inherit' }) // adjust flags to your AutoClip version
  } catch {
    console.error('AutoClip failed. Check AUTOCLIP_CMD and that Ollama + Whisper are running.')
    process.exit(3)
  }
}

const clips = findClips(clipsDir)
if (clips.length === 0) {
  console.error(`No clips (.mp4/.mov/.webm) found in ${clipsDir}`)
  process.exit(4)
}

// One reel draft per clip. caption is a non-empty placeholder (the Import schema
// requires it); the human writes the real caption after importing.
const posts = clips.map((p) => ({
  channel: 'instagram',
  format: 'reel',
  week,
  caption: `DRAFT - write caption for ${basename(p)}`,
  hashtags: [],
  tool: 'clips',
  ai_generated: false,
  asset_note: `Local clip (your own footage): ${p}`,
}))

writeFileSync(outFile, JSON.stringify({ posts }, null, 2))
console.log(`Wrote ${posts.length} reel drafts to ${outFile}. Paste it into /admin/marketing -> Import box.`)
