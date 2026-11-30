'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PHOTOGRAPHER_NAV, CLIENT_NAV } from '@/lib/photographer-nav'
import { cn } from '@/lib/utils'

type Unread = { messages: number; notifications: number; sessions: number }

// Account sidebar: avatar + name on top, a muted "Your account" label, then the
// nav. On mobile it collapses into a horizontal row of tabs. Active item is a
// soft filled row; Messages/Notifications show unread badges.
export function AccountSidebar({
  name,
  avatarUrl,
  unread,
  variant,
}: {
  name: string
  avatarUrl: string | null
  unread: Unread
  variant: 'photographer' | 'client'
}) {
  const pathname = usePathname()
  const nav = variant === 'client' ? CLIENT_NAV : PHOTOGRAPHER_NAV
  const initial = name.trim().charAt(0).toUpperCase() || 'G'

  return (
    <aside className="md:w-64 md:shrink-0">
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt=""
              width={44}
              height={44}
              className="size-11 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-lg font-bold text-foreground"
            >
              {initial}
            </span>
          )}
          <p className="min-w-0 truncate font-bold tracking-[-0.02em]">{name}</p>
        </div>

        <p className="mt-6 px-2 text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">
          Your account
        </p>
        <nav
          aria-label="Account"
          className="mt-2 flex gap-1 overflow-x-auto md:flex-col md:overflow-visible"
        >
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
            const count = item.badge ? unread[item.badge] : 0
            const Icon = item.icon
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  active
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="whitespace-nowrap">{item.label}</span>
                {count > 0 ? (
                  <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                    {count > 99 ? '99+' : count}
                  </span>
                ) : null}
              </Link>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}
