import Image from 'next/image'
import { MARQUEE_PHOTOS, type MarqueePhoto } from '@/config/marquee-photos'

// Alternating asymmetric corner treatments: A, B, C by position.
const RADII = [
  'rounded-tl-[100px]',
  'rounded-tr-[100px] rounded-bl-[40px]',
  'rounded-[40px]',
]

function Card({ photo, index }: { photo: MarqueePhoto; index: number }) {
  return (
    <div
      className={`ed-marquee-card ed-photo relative aspect-[5/7] w-[200px] shrink-0 sm:w-[240px] ${RADII[index % RADII.length]}`}
    >
      <Image
        src={photo.src}
        alt={photo.alt}
        width={1000}
        height={1400}
        loading={index < 3 ? 'eager' : 'lazy'}
        sizes="(max-width: 640px) 200px, 240px"
        className="size-full object-cover"
      />
    </div>
  )
}

// Full-width photo marquee that auto-scrolls left, always playing (pure CSS).
// The track holds two identical sets so the -50% loop is seamless; the second
// set is decorative (aria-hidden). It pauses only on hover (fine pointer).
export function EditorialMarquee() {
  return (
    <section aria-label="Example graduation photos" className="overflow-hidden bg-[var(--ed-paper)] pb-12 pt-4">
      <div className="ed-marquee">
        <div className="ed-marquee-track">
          {MARQUEE_PHOTOS.map((photo, i) => (
            <Card key={photo.src} photo={photo} index={i} />
          ))}
          <div className="ed-marquee-dup contents" aria-hidden>
            {MARQUEE_PHOTOS.map((photo, i) => (
              <Card key={`dup-${photo.src}`} photo={photo} index={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
