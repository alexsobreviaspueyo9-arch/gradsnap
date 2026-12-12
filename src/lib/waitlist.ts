import { z } from 'zod'
import { WAITLIST_ROLES, type WaitlistRole } from '@/types/database'

// Public waitlist form (/waitlist). Validated here because the action is
// reachable by anyone; `website` is a honeypot real people never fill in.
// UTM values come from the URL (hidden inputs), so they're length-capped and
// otherwise trusted as free text.
const UTM_MAX = 150

const schema = z.object({
  email: z.string().trim().pipe(z.email('Please enter a valid email.').max(200)),
  role: z.enum(WAITLIST_ROLES, { message: 'Please choose who you are.' }),
  // Optional <input type="date"> → '' when left blank.
  graduation_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid graduation date.')
    .optional()
    .or(z.literal('')),
  utm_source: z.string().max(UTM_MAX).optional(),
  utm_medium: z.string().max(UTM_MAX).optional(),
  utm_campaign: z.string().max(UTM_MAX).optional(),
  website: z.string().max(0).optional(),
})

export type WaitlistInput = {
  email: string
  role: WaitlistRole
  graduationDate: string | null
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
}

export type ParseResult =
  | { ok: true; data: WaitlistInput }
  | { ok: false; bot: true }
  | { ok: false; bot: false; error: string }

const empty = (v: string | undefined): string | null => (v && v.trim() ? v.trim() : null)

export function parseWaitlist(fd: FormData): ParseResult {
  const raw = Object.fromEntries(
    ['email', 'role', 'graduation_date', 'utm_source', 'utm_medium', 'utm_campaign', 'website'].map(
      (k) => [k, String(fd.get(k) ?? '')]
    )
  )
  if (raw.website) return { ok: false, bot: true }
  const res = schema.safeParse(raw)
  if (!res.success) return { ok: false, bot: false, error: res.error.issues[0].message }
  const d = res.data
  return {
    ok: true,
    data: {
      email: d.email.trim().toLowerCase(),
      role: d.role,
      graduationDate: empty(d.graduation_date),
      utmSource: empty(d.utm_source),
      utmMedium: empty(d.utm_medium),
      utmCampaign: empty(d.utm_campaign),
    },
  }
}
