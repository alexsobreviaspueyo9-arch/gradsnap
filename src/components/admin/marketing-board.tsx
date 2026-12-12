'use client'

import { useRef, useState, useTransition, type ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { canApprove } from '@/lib/marketing/posts'
import { slideFileName, captionWithHashtags, isStaticFormat } from '@/lib/marketing/design'
import {
  generateCalendar,
  importCalendar,
  approvePost,
  rejectPost,
  editPost,
  setConsent,
  markPosted,
  markPublished,
  uploadMarketingAsset,
} from '@/app/admin/marketing/actions'
import type { ImportResult } from '@/app/admin/marketing/actions'
import { audienceForMarket } from '@/lib/marketing/markets'
import type { MarketId, MarketingSlide } from '@/types/database'
import type { MarketingPost } from '@/lib/marketing/types'

const STATUS_TONE: Record<string, string> = {
  draft: 'bg-muted text-foreground',
  approved: 'bg-accent text-accent-foreground',
  rejected: 'bg-muted text-muted-foreground',
  posted: 'bg-accent text-accent-foreground',
}

export function MarketingBoard({
  market,
  posts,
  modelEnabled,
}: {
  market: MarketId
  posts: MarketingPost[]
  modelEnabled: boolean
}) {
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const [importJson, setImportJson] = useState('')
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const draftCount = posts.filter((p) => p.status === 'draft').length
  // The in-app generator/import run against the legacy audience; markets without
  // one (M5-M7) are planned with the Claude Code command instead.
  const audience = audienceForMarket(market)

  function handleGenerate() {
    if (!audience) return
    if (draftCount > 0 && !window.confirm(`There are ${draftCount} drafts for this market. Generate 8 more weeks?`)) {
      return
    }
    setMessage(null)
    startTransition(async () => {
      const res = await generateCalendar(audience, 8)
      setMessage(
        res.ok
          ? `Created ${res.created} posts${res.flagged ? `, ${res.flagged} flagged for review` : ''}.`
          : (res.error ?? 'Generation failed.')
      )
    })
  }

  function handleImport() {
    if (!audience) return
    setImportResult(null)
    startTransition(async () => {
      setImportResult(await importCalendar(audience, importJson))
    })
  }

  const weeks = [...new Set(posts.map((p) => p.week))].sort((a, b) => a - b)

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={handleGenerate} disabled={isPending || !modelEnabled || !audience} className="h-11 px-5">
          {isPending ? 'Generating…' : 'Generate 8 weeks'}
        </Button>
        {!audience && (
          <p className="text-sm text-muted-foreground">Plan this market with the Claude Code command, then Import the posts.</p>
        )}
        {audience && !modelEnabled && (
          <p className="text-sm text-muted-foreground">Set ANTHROPIC_API_KEY to enable generation.</p>
        )}
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </div>

      <details className="rounded-[var(--radius-card)] border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Import posts from JSON</summary>
        <div className="mt-3 space-y-3">
          <Label htmlFor="import-json">
            Paste an object with a &quot;posts&quot; array, or a bare array of posts, matching the generator schema.
          </Label>
          <Textarea
            id="import-json"
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            rows={8}
            className="font-mono text-xs"
            placeholder={'{ "posts": [ { "channel": "instagram", "format": "reel", "week": 1, "caption": "..." } ] }'}
          />
          <Button
            type="button"
            onClick={handleImport}
            disabled={isPending || !importJson.trim() || !audience}
            className="h-11 px-5"
          >
            {isPending ? 'Importing…' : 'Import as drafts'}
          </Button>
          {importResult &&
            (importResult.ok ? (
              <div className="text-sm">
                <p className="text-muted-foreground">
                  Imported {importResult.created} {importResult.created === 1 ? 'post' : 'posts'} as drafts
                  {importResult.skipped ? `, ${importResult.skipped} skipped (already loaded)` : ''}
                  {importResult.rejected && importResult.rejected.length > 0
                    ? `, ${importResult.rejected.length} rejected:`
                    : '.'}
                </p>
                {importResult.rejected && importResult.rejected.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {importResult.rejected.map((r) => (
                      <li key={r.index} className="text-destructive">
                        Post {r.index + 1}: {r.reasons.join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-sm text-destructive">{importResult.error}</p>
            ))}
        </div>
      </details>

      {posts.length === 0 ? (
        <p className="rounded-[var(--radius-card)] border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No posts yet. Generate a calendar to begin.
        </p>
      ) : (
        <div className="space-y-8">
          {weeks.map((week) => (
            <div key={week}>
              <h3 className="mb-3 text-lg font-bold tracking-[-0.03em]">
                Week {week} <span className="text-muted-foreground tabular-nums">({posts.filter((p) => p.week === week).length})</span>
              </h3>
              <div className="space-y-4">
                {posts.filter((p) => p.week === week).map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function PostCard({ post }: { post: MarketingPost }) {
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [consent, setConsentState] = useState(post.consent_confirmed)

  const [caption, setCaption] = useState(post.caption ?? '')
  const [hashtags, setHashtags] = useState((post.hashtags ?? []).join(' '))
  const [script, setScript] = useState(post.script ?? '')
  const [shotList, setShotList] = useState(post.shot_list ?? '')
  const [targetNote, setTargetNote] = useState(post.target_note ?? '')
  const [assetNote, setAssetNote] = useState(post.asset_note ?? '')

  const approveGate = canApprove({ flagged: post.flagged, asset_note: assetNote || null, consent_confirmed: consent })

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, okMsg?: string) {
    setNote(null)
    startTransition(async () => {
      const res = await fn()
      setNote(res.ok ? (okMsg ?? null) : (res.error ?? 'Something went wrong.'))
    })
  }

  function handleCopy() {
    const text = [post.caption, (post.hashtags ?? []).join(' '), post.script ?? '', post.utm_url ?? ''].filter(Boolean).join('\n\n')
    void navigator.clipboard.writeText(text)
    setNote('Copied.')
  }

  function handleSaveEdit() {
    run(
      () =>
        editPost(post.id, {
          caption,
          hashtags: hashtags.split(/\s+/).filter(Boolean),
          script: script || null,
          shot_list: shotList || null,
          target_note: targetNote || null,
          asset_note: assetNote || null,
        }),
      'Saved.'
    )
    setEditing(false)
  }

  return (
    <article className="rounded-[var(--radius-card)] border border-border bg-card p-5">
      <header className="flex flex-wrap items-center gap-2 text-sm">
        <Badge className={STATUS_TONE[post.status]}>{post.status}</Badge>
        <span className="font-semibold">{post.channel}</span>
        <span className="text-muted-foreground">· {post.format}</span>
        {post.scheduled_for && <span className="text-muted-foreground">· {post.scheduled_for}</span>}
        <span className="text-muted-foreground">· week {post.week}</span>
      </header>

      {post.flagged && (
        <p className="mt-3 rounded-[var(--radius-control)] bg-muted p-3 text-sm text-destructive">Flagged: {post.flagged}</p>
      )}

      {editing ? (
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor={`caption-${post.id}`}>Caption</Label>
            <Textarea id={`caption-${post.id}`} value={caption} onChange={(e) => setCaption(e.target.value)} rows={3} />
          </div>
          <div>
            <Label htmlFor={`hashtags-${post.id}`}>Hashtags (space-separated)</Label>
            <Input id={`hashtags-${post.id}`} value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
          </div>
          <div>
            <Label htmlFor={`script-${post.id}`}>Script</Label>
            <Textarea id={`script-${post.id}`} value={script} onChange={(e) => setScript(e.target.value)} rows={3} />
          </div>
          <div>
            <Label htmlFor={`shot-${post.id}`}>Shot list</Label>
            <Textarea id={`shot-${post.id}`} value={shotList} onChange={(e) => setShotList(e.target.value)} rows={2} />
          </div>
          <div>
            <Label htmlFor={`target-${post.id}`}>Target note</Label>
            <Input id={`target-${post.id}`} value={targetNote} onChange={(e) => setTargetNote(e.target.value)} />
          </div>
          <div>
            <Label htmlFor={`asset-${post.id}`}>Asset note</Label>
            <Input id={`asset-${post.id}`} value={assetNote} onChange={(e) => setAssetNote(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={handleSaveEdit} disabled={isPending} className="h-11 px-4">Save</Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(false)} className="h-11 px-4">Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          <p className="whitespace-pre-wrap">{post.caption}</p>
          {(post.hashtags ?? []).length > 0 && <p className="text-muted-foreground">{(post.hashtags ?? []).join(' ')}</p>}
          {post.script && <p className="whitespace-pre-wrap border-t border-border pt-2"><span className="font-semibold">Script:</span> {post.script}</p>}
          {post.shot_list && <p className="whitespace-pre-wrap"><span className="font-semibold">Shot list:</span> {post.shot_list}</p>}
          {post.utm_url && (
            <a href={post.utm_url} target="_blank" rel="noopener noreferrer" className="inline-block font-semibold text-foreground underline underline-offset-4">
              Tracked link
            </a>
          )}
          {post.posted_url && (
            <a href={post.posted_url} target="_blank" rel="noopener noreferrer" className="block text-muted-foreground underline underline-offset-4">
              Posted: {post.posted_url}
            </a>
          )}
        </div>
      )}

      {!editing && (post.asset_note || post.target_note) && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-border p-3 text-sm">
          <p className="font-semibold">Before you publish</p>
          {post.asset_note && <p className="mt-1 text-muted-foreground">Asset: {post.asset_note}</p>}
          {post.target_note && <p className="mt-1 text-muted-foreground">Note: {post.target_note}</p>}
        </div>
      )}

      {(assetNote || post.asset_note) && (
        <label className="mt-4 flex items-center gap-2 text-sm">
          <Checkbox
            checked={consent}
            onCheckedChange={(v) => {
              const next = v === true
              setConsentState(next)
              run(() => setConsent(post.id, next).then((r) => ({ ok: r.ok })))
            }}
          />
          Consent confirmed for the people/asset shown
        </label>
      )}

      {!editing && (
        <footer className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => run(() => approvePost(post.id), 'Approved.')}
            disabled={isPending || post.status === 'approved' || !approveGate.ok}
            className="h-11 px-4"
          >
            Approve
          </Button>
          <Button type="button" variant="secondary" onClick={() => setEditing(true)} className="h-11 px-4">Edit</Button>
          <Button type="button" variant="secondary" onClick={() => run(() => rejectPost(post.id).then((r) => ({ ok: r.ok })), 'Rejected.')} disabled={isPending} className="h-11 px-4">Reject</Button>
          <Button type="button" variant="secondary" onClick={handleCopy} className="h-11 px-4">Copy</Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const url = window.prompt('Posted URL (optional):') ?? ''
              run(() => markPosted(post.id, url).then((r) => ({ ok: r.ok })), 'Marked posted.')
            }}
            disabled={isPending}
            className="h-11 px-4"
          >
            Mark posted
          </Button>
        </footer>
      )}

      {(post.status === 'approved' || post.status === 'posted') && <DesignPanel post={post} />}

      {note && <p className="mt-3 text-sm text-muted-foreground">{note}</p>}
    </article>
  )
}

// Shown after Approve: rendered slide images for static posts (with downloads and
// an optional photo), or shoot notes for reels. Humans publish; nothing posts here.
function DesignPanel({ post }: { post: MarketingPost }) {
  const [isPending, startTransition] = useTransition()
  const [note, setNote] = useState<string | null>(null)
  const [photoVersion, setPhotoVersion] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const slides = (post.slides ?? []) as MarketingSlide[]
  const isReel = post.format === 'reel'

  function handleCopyCaption() {
    void navigator.clipboard.writeText(captionWithHashtags(post.caption, post.hashtags ?? []))
    setNote('Caption + hashtags copied.')
  }

  function handlePublished() {
    setNote(null)
    startTransition(async () => {
      const r = await markPublished(post.id)
      setNote(r.ok ? 'Marked as published.' : 'Could not update.')
    })
  }

  async function pngBytes(i: number): Promise<Uint8Array> {
    const res = await fetch(`/api/marketing/render?postId=${post.id}&slide=${i}&v=${photoVersion}`)
    if (!res.ok) throw new Error(await res.text())
    return new Uint8Array(await res.arrayBuffer())
  }

  function download(data: Uint8Array, name: string, type: string) {
    // Copy into a fresh ArrayBuffer-backed view so it's a valid BlobPart.
    const objectUrl = URL.createObjectURL(new Blob([new Uint8Array(data)], { type }))
    const a = document.createElement('a')
    a.href = objectUrl
    a.download = name
    a.click()
    URL.revokeObjectURL(objectUrl)
  }

  function handleDownloadOne(i: number) {
    setNote(null)
    startTransition(async () => {
      try {
        download(await pngBytes(i), slideFileName(post.scheduled_for, post.format, i), 'image/png')
      } catch (e) {
        setNote(e instanceof Error ? e.message : 'Download failed.')
      }
    })
  }

  function handleDownloadAll() {
    setNote(null)
    startTransition(async () => {
      try {
        const files: Record<string, Uint8Array> = {}
        for (let i = 0; i < slides.length; i += 1) {
          files[slideFileName(post.scheduled_for, post.format, i)] = await pngBytes(i)
        }
        const { zipSync } = await import('fflate')
        download(zipSync(files), `${post.scheduled_for ?? 'undated'}_${post.format}.zip`, 'application/zip')
      } catch (e) {
        setNote(e instanceof Error ? e.message : 'Download failed.')
      }
    })
  }

  function handlePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const fd = new FormData()
    fd.set('file', file)
    setNote(null)
    startTransition(async () => {
      const r = await uploadMarketingAsset(post.id, fd)
      if (r.ok) {
        setPhotoVersion((v) => v + 1)
        setNote('Photo added.')
      } else {
        setNote(r.error ?? 'Upload failed.')
      }
    })
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      {isReel ? (
        <div className="space-y-2 text-sm">
          <p className="font-semibold">Video needed</p>
          {post.shot_list && <p className="whitespace-pre-wrap text-muted-foreground">Shot list: {post.shot_list}</p>}
          {post.script && <p className="whitespace-pre-wrap text-muted-foreground">Script: {post.script}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={handleCopyCaption} className="h-11 px-4">Copy caption + hashtags</Button>
            <Button type="button" variant="secondary" onClick={handlePublished} disabled={isPending} className="h-11 px-4">Mark as published</Button>
          </div>
        </div>
      ) : isStaticFormat(post.format) && slides.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No slides yet — add a <code>slides</code> array to this post (Import or seed) to render images.
        </p>
      ) : isStaticFormat(post.format) ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {slides.map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                {/* Admin-only dynamic render from our own route; next/image adds no value here. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/marketing/render?postId=${post.id}&slide=${i}&v=${photoVersion}`}
                  alt={`Slide ${i + 1}`}
                  width={120}
                  loading="lazy"
                  className="h-auto rounded-[var(--radius-control)] border border-border"
                />
                <button type="button" onClick={() => handleDownloadOne(i)} className="text-xs font-semibold text-foreground underline underline-offset-2">
                  PNG {i + 1}
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={handleDownloadAll} disabled={isPending} className="h-11 px-4">Download all</Button>
            <Button type="button" variant="secondary" onClick={handleCopyCaption} className="h-11 px-4">Copy caption + hashtags</Button>
            <Button type="button" variant="secondary" onClick={handlePublished} disabled={isPending} className="h-11 px-4">Mark as published</Button>
            {post.asset_note && (
              <>
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={isPending} className="h-11 px-4">Add photo</Button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={handlePhoto} />
              </>
            )}
          </div>
        </div>
      ) : null}
      {note && <p className="mt-2 text-sm text-muted-foreground">{note}</p>}
    </div>
  )
}
