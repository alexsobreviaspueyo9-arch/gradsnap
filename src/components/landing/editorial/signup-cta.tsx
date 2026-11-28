'use client'

import Link from 'next/link'
import { trackEvent } from '@/lib/posthog'

// A signup entry point that preserves the existing `signup_started` analytics
// event (fired by the old role cards). Behaviour and route are unchanged.
export function SignupCta({
  href,
  role,
  className,
  children,
}: {
  href: string
  role: 'client' | 'photographer'
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link href={href} className={className} onClick={() => trackEvent('signup_started', { role })}>
      {children}
    </Link>
  )
}
