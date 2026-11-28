import Image from 'next/image'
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
      <Image
        src={photo.src}
        alt=""
        fill
        sizes="(max-width: 640px) 200px, 260px"
        className="object-cover"
      />
    </div>
  )
}

// Full-width photo marquee sliding left. The track holds two identical sets so
// the -50% loop is seamless; the second set is decorative (aria-hidden) and is
// hidden under reduced motion, where the strip becomes a snap-scroll instead.
export function EditorialMarquee() {
  return (
    <section
      aria-label="Example graduation photos"
      className="overflow-hidden bg-[var(--ed-paper)] py-16"
    >
      <div className="ed-marquee gs-scrollbar-none">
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
    </section>
  )
}
