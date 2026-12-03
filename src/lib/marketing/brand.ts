// The visual system for rendered marketing images. One file to tweak the look;
// the render route reads everything from here. No React, no DB — safe anywhere.

export const BRAND = {
  bg: '#FBF8F3',
  text: '#1B0A0F',
  accent: '#E4572E',
  darkBg: '#1B0A0F',
  darkText: '#FBF8F3',
  photoOverlay: 'rgba(27, 10, 15, 0.55)',
} as const

export type StaticFormat = 'carousel' | 'post' | 'story'
export const STATIC_FORMATS: StaticFormat[] = ['carousel', 'post', 'story']

export const SLIDE_SIZE: Record<StaticFormat, { width: number; height: number }> = {
  carousel: { width: 1080, height: 1350 },
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
}

// Instagram's UI overlaps the top and bottom of a story; keep text inside this.
export const STORY_SAFE_MARGIN = 140
export const SLIDE_PADDING = 96

// Inter Tight TTFs the render route loads from /public/fonts. If they are not
// there yet the route falls back to a default sans (see loadFonts()).
export const FONT_FAMILY = 'Inter Tight'
export const FONT_FILES = {
  light: 'InterTight-Light.ttf', // 300
  bold: 'InterTight-Bold.ttf', // 700
  extraBold: 'InterTight-ExtraBold.ttf', // 800
} as const

// Slides alternate light and dark by index (a photo background overrides this).
export function slideTheme(index: number): { bg: string; text: string } {
  return index % 2 === 0 ? { bg: BRAND.bg, text: BRAND.text } : { bg: BRAND.darkBg, text: BRAND.darkText }
}

// Headline auto-shrinks to stay on at most four lines. A rough character-count
// heuristic — satori can't measure before layout, so we scale down as text grows.
export function headlineSize(text: string, format: StaticFormat): number {
  const base = format === 'story' ? 128 : 112
  const len = text.trim().length
  if (len <= 20) return base
  if (len <= 40) return Math.round(base * 0.78)
  if (len <= 70) return Math.round(base * 0.6)
  return Math.round(base * 0.48)
}

// A slide whose headline is just a number renders as a numbered step: the number
// huge, the sub promoted to headline-sized body.
export function isNumberedStep(headline: string): boolean {
  return /^\d{1,2}$/.test(headline.trim())
}
