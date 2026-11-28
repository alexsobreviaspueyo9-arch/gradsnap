import { CONTACT_EMAIL, CONTACT_PATH } from '@/lib/site'

// Public contact + social links shown in the site footer. Fill in the social
// URLs when the accounts exist; empty values are not rendered. No GradSnap
// social accounts are wired in the repo yet, so these start empty.
export const SITE_SOCIAL: { label: string; href: string }[] = [
  { label: 'Instagram', href: '' }, // e.g. https://instagram.com/gradsnap
  { label: 'TikTok', href: '' }, // e.g. https://tiktok.com/@gradsnap
].filter((s) => s.href.length > 0)

export const SITE_CONTACT = {
  email: CONTACT_EMAIL,
  path: CONTACT_PATH,
}
