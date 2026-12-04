// GET /api/marketing/render?postId=<uuid>&slide=<n> — admin-only.
// Renders one slide of a static post to a PNG with next/og (satori), no headless
// browser. Renders ONLY from the stored slides text, and blocks if that text
// fails the forbidden-claim guardrail. Nothing is ever posted automatically.

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import type { ReactElement } from 'react'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/admin-email'
import { createServiceClient } from '@/lib/supabase/service'
import { validateSlides, isStaticFormat } from '@/lib/marketing/design'
import {
  BRAND,
  SLIDE_SIZE,
  SLIDE_PADDING,
  STORY_SAFE_MARGIN,
  FONT_FAMILY,
  FONT_FILES,
  slideTheme,
  headlineSize,
  isNumberedStep,
  type StaticFormat,
} from '@/lib/marketing/brand'
import type { MarketingSlide } from '@/types/database'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Font = { name: string; data: Buffer; weight: 300 | 700 | 800; style: 'normal' }

// Load Inter Tight from /public/fonts if present; otherwise render with satori's
// default sans so the route never 500s on a missing font.
async function loadFonts(): Promise<Font[] | undefined> {
  const dir = path.join(process.cwd(), 'public', 'fonts')
  try {
    const [light, bold, extraBold] = await Promise.all([
      readFile(path.join(dir, FONT_FILES.light)),
      readFile(path.join(dir, FONT_FILES.bold)),
      readFile(path.join(dir, FONT_FILES.extraBold)),
    ])
    return [
      { name: FONT_FAMILY, data: light, weight: 300, style: 'normal' },
      { name: FONT_FAMILY, data: bold, weight: 700, style: 'normal' },
      { name: FONT_FAMILY, data: extraBold, weight: 800, style: 'normal' },
    ]
  } catch {
    return undefined
  }
}

// Optional full-bleed photo background from the admin-only bucket, keyed by post id.
async function loadPhoto(postId: string): Promise<string | null> {
  try {
    const { data } = await createServiceClient().storage.from('marketing-assets').download(postId)
    if (!data) return null
    const buf = Buffer.from(await data.arrayBuffer())
    return `data:${data.type || 'image/jpeg'};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

function wordmark(textColor: string): ReactElement {
  return (
    <div style={{ display: 'flex', alignItems: 'center', fontSize: 40, fontWeight: 700, color: textColor }}>
      gradsnap
      <div style={{ width: 14, height: 14, borderRadius: 999, background: BRAND.accent, marginLeft: 6 }} />
    </div>
  )
}

function slideElement(
  slide: MarketingSlide,
  index: number,
  total: number,
  format: StaticFormat,
  photo: string | null
): ReactElement {
  const theme = photo ? { bg: 'transparent', text: BRAND.darkText } : slideTheme(index)
  const padV = format === 'story' ? STORY_SAFE_MARGIN : SLIDE_PADDING
  const numbered = isNumberedStep(slide.headline)
  const headText = numbered ? slide.sub || slide.headline : slide.headline
  const headPx = numbered ? headlineSize(headText, format) : headlineSize(slide.headline, format)

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: `${padV}px ${SLIDE_PADDING}px`,
        background: photo ? BRAND.bg : theme.bg,
        color: theme.text,
      }}
    >
      {photo ? (
        <>
          {/* satori renders this to PNG — not a DOM <img>, so next/image and alt rules don't apply. */}
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img
            src={photo}
            width={SLIDE_SIZE[format].width}
            height={SLIDE_SIZE[format].height}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: BRAND.photoOverlay }} />
        </>
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center', position: 'relative' }}>
        {numbered ? (
          <div style={{ display: 'flex', fontSize: format === 'story' ? 420 : 360, fontWeight: 800, letterSpacing: '-0.05em', lineHeight: 1, color: BRAND.accent }}>
            {slide.headline.trim()}
          </div>
        ) : null}
        <div
          style={{
            display: 'flex',
            fontWeight: 800,
            fontSize: headPx,
            letterSpacing: '-0.05em',
            lineHeight: 1.02,
            maxHeight: headPx * 1.02 * 4,
            overflow: 'hidden',
          }}
        >
          {headText}
        </div>
        {!numbered && slide.sub.trim() ? (
          <div style={{ display: 'flex', marginTop: 28, fontWeight: 300, fontSize: Math.round(headPx * 0.34), lineHeight: 1.25 }}>
            {slide.sub}
          </div>
        ) : null}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', position: 'relative' }}>
        {wordmark(theme.text)}
        {format === 'carousel' ? (
          <div style={{ display: 'flex', fontSize: 36, fontWeight: 700, color: theme.text }}>
            {index + 1}/{total}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export async function GET(request: Request): Promise<Response> {
  // Admin-only, same check as the rest of the marketing area; non-admins get 404.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!isAdminEmail(user?.email ?? null)) return new Response('Not found', { status: 404 })

  const url = new URL(request.url)
  const postId = url.searchParams.get('postId')
  const slideIndex = Number(url.searchParams.get('slide') ?? '0')
  if (!postId || !Number.isInteger(slideIndex) || slideIndex < 0) {
    return new Response('Bad request', { status: 400 })
  }

  const { data: post } = await createServiceClient()
    .from('marketing_posts')
    .select('format, slides, asset_note')
    .eq('id', postId)
    .maybeSingle()
  if (!post) return new Response('Post not found', { status: 404 })
  if (!isStaticFormat(post.format)) return new Response('Only static formats render', { status: 400 })

  const slides = (post.slides ?? []) as MarketingSlide[]
  if (slides.length === 0) return new Response('No slides to render', { status: 400 })
  if (slideIndex >= slides.length) return new Response('Slide out of range', { status: 400 })

  const guard = validateSlides(slides)
  if (!guard.ok) return new Response(`Blocked: ${guard.reasons.join(', ')}`, { status: 400 })

  const [fonts, photo] = await Promise.all([loadFonts(), post.asset_note ? loadPhoto(postId) : Promise.resolve(null)])
  const format = post.format as StaticFormat

  return new ImageResponse(slideElement(slides[slideIndex], slideIndex, slides.length, format, photo), {
    ...SLIDE_SIZE[format],
    ...(fonts ? { fonts } : {}),
  })
}
