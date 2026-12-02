import type { Metadata } from 'next'
import Image from 'next/image'
import { Mail } from 'lucide-react'
import { CONTACT_EMAIL, CONTACT_PATH } from '@/lib/site'
import { PublicShell } from '@/components/brand/public-shell'
import { PageHeader } from '@/components/dashboard/page-header'

export const metadata: Metadata = {
  title: 'Contact | GradSnap',
  description: 'Meet the team behind GradSnap and get in touch.',
  alternates: { canonical: CONTACT_PATH },
}

// TODO(owner): fill these in. Leave a field empty ('') to hide that section.
const CONTACT = {
  foundersImage: '', // e.g. '/founders.jpg' — placeholder box shown until set
  email: CONTACT_EMAIL, // or '' to hide
  instagram: '', // full URL, e.g. 'https://instagram.com/gradsnap'
  tiktok: '', // full URL, e.g. 'https://tiktok.com/@gradsnap'
}

const socials = [
  CONTACT.instagram ? { label: 'Instagram', href: CONTACT.instagram } : null,
  CONTACT.tiktok ? { label: 'TikTok', href: CONTACT.tiktok } : null,
].filter((s): s is { label: string; href: string } => s !== null)

const CARD = 'rounded-2xl border border-border bg-card p-6 sm:p-8'

export default function ContactPage() {
  return (
    <PublicShell>
      <PageHeader title="Contact" description="Meet the team behind GradSnap and get in touch." />
      <div className="max-w-2xl space-y-4">
        <section className={CARD}>
          {CONTACT.foundersImage ? (
            <Image
              src={CONTACT.foundersImage}
              alt="Toni & Alex"
              width={640}
              height={400}
              className="mb-4 w-full rounded-xl object-cover"
            />
          ) : (
            <div className="mb-4 flex aspect-[16/10] w-full items-center justify-center rounded-xl border border-dashed border-border bg-muted text-sm font-medium text-muted-foreground">
              Toni &amp; Alex
            </div>
          )}
          <h2 className="text-xl font-bold tracking-[-0.02em]">Our mission</h2>
          <p className="mt-2 text-muted-foreground">
            Graduation is a once-in-a-lifetime milestone, and every student deserves great photos of
            it. We built GradSnap to make booking a talented local photographer at Virginia Tech
            easy and affordable, so no one looks back and wishes they had captured the moment.
          </p>
        </section>

        {CONTACT.email ? (
          <section className={CARD}>
            <h2 className="text-xl font-bold tracking-[-0.02em]">Email</h2>
            <a
              href={`mailto:${CONTACT.email}`}
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-base font-semibold underline underline-offset-4"
            >
              <Mail className="size-5" strokeWidth={1.75} aria-hidden />
              {CONTACT.email}
            </a>
          </section>
        ) : null}

        {socials.length > 0 ? (
          <section className={CARD}>
            <h2 className="text-xl font-bold tracking-[-0.02em]">Follow us</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold hover:bg-secondary"
                >
                  {s.label}
                </a>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </PublicShell>
  )
}
