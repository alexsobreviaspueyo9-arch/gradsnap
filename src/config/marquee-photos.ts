export type MarqueePhoto = { src: string; alt: string; credit?: string }

// Landing marquee photos. Placeholder files live in public/marquee/ (01-12.webp);
// replace them with real, permissioned portraits (see public/marquee/README.txt).
// Alt text describes the scene — no school names, logos or mascots.
export const MARQUEE_PHOTOS: MarqueePhoto[] = [
  { src: '/marquee/01.webp', alt: 'A graduate in a gown raising a fist as a cap flies overhead' },
  { src: '/marquee/02.webp', alt: 'Graduates in silhouette on a hilltop throwing their caps into a sunset sky' },
  { src: '/marquee/03.webp', alt: 'A historic stone hall seen across a wide green campus lawn on a clear day' },
  { src: '/marquee/04.webp', alt: 'Students walking across a campus lawn toward the library at dusk' },
  { src: '/marquee/05.webp', alt: 'A stone campus clock tower photographed in black and white' },
  { src: '/marquee/06.webp', alt: 'A graduate laughing as confetti falls around them' },
  { src: '/marquee/07.webp', alt: 'A group of friends in caps and gowns hugging after the ceremony' },
  { src: '/marquee/08.webp', alt: 'A quiet quad lined with trees in warm afternoon light' },
  { src: '/marquee/09.webp', alt: 'A graduate holding a diploma and smiling at the camera' },
  { src: '/marquee/10.webp', alt: 'A stone archway framing a path across campus' },
  { src: '/marquee/11.webp', alt: 'A graduate tossing their cap high against an open sky' },
  { src: '/marquee/12.webp', alt: 'Two graduates walking together across a sunlit lawn' },
]
