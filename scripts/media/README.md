# scripts/media (local only — never deployed to Vercel)

Local marketing media tools for the GradSnap marketing agent. Not imported by the
Next app; excluded from Vercel via `.vercelignore`. Downloads/outputs are gitignored.

## fetch-ref.mjs — study a reference reel
```
node scripts/media/fetch-ref.mjs <public-video-url>
```
Downloads ONE public video with yt-dlp (no login, no cookies) into `refs/<timestamp>/`.
Every run first deletes `refs/` entries older than **7 days**. Copy the *formula*
(pacing, structure) — never re-upload the video. Needs `yt-dlp` on PATH.

## clips.mjs — long footage → reel drafts
```
node scripts/media/clips.mjs <clips-dir | long-video> [--week=N] [--out=drafts.json]
```
Maps short clips to a `{ posts: [...] }` file you paste into **/admin/marketing →
Import box** as reel drafts (`format: reel`, `ai_generated: false` — your own footage).
Clipping itself is AutoClip (github.com/zhouxiaoka/autoclip, local Ollama + Whisper):
pass a directory of clips it already made, or pass a long video and set
`AUTOCLIP_CMD` to your AutoClip CLI so this wrapper runs it first.

Both are Windows/local dev tools. Nothing here ships to production.
