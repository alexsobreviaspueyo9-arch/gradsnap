'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Pause, Play } from 'lucide-react'
import { PLACEHOLDER_PHOTOS, type PlaceholderPhoto } from '@/lib/placeholder-photos'

const PHOTOS: PlaceholderPhoto[] = Object.values(PLACEHOLDER_PHOTOS)

// Alternating corner treatments: A, B, C by position.
const RADII = [
  'rounded-tl-[100px]',
  'rounded-tr-[100px] rounded-bl-[40px]',
  'rounded-[40px]',
]

function Card({ photo, index }: { photo: PlaceholderPhoto; index: number }) {
  return (
    <div
      className={`ed-marquee-card ed-photo relative aspect-[5/7] w-[200px] shrink-0 sm:w-[260px] ${RADII[index % RADII.length]}`}
    >
      <Image src={photo.src} alt="" fill sizes="(max-width: 640px) 200px, 260px" className="object-cover" />
    </div>
  )
}

// Full-width photo marquee that auto-slides left. The track holds two identical
// sets so the -50% loop is seamless; the second set is decorative (aria-hidden).
// Pauses on hover/focus and via an explicit button. Under reduced motion it
// keeps moving, only slower (handled in CSS).
export function EditorialMarquee() {
  const [paused, setPaused] = useState(false)
  return (
    <section aria-label="Example graduation photos" className="overflow-hidden bg-[var(--ed-paper)] pb-8 pt-4">
      <div className={`ed-marquee${paused ? ' is-paused' : ''}`}>
        <div className="ed-marquee-track">
          {PHOTOS.map((photo, i) => (
            <Card key={photo.src} photo={photo} index={i} />
          ))}
          <div className="ed-marquee-dup contents" aria-hidden>
            {PHOTOS.map((photo, i) => (
              <Card key={`dup-${photo.src}`} photo={photo} index={i} />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ed-line)] px-4 text-sm font-bold text-[color:var(--ed-ink)] transition-colors duration-500 hover:bg-[var(--ed-maroon-700)] hover:text-[color:var(--ed-on-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ed-orange)]"
        >
          {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          {paused ? 'Play' : 'Pause'} photos
        </button>
      </div>
    </section>
  )
}
