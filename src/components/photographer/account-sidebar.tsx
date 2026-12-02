'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Settings, LogOut } from 'lucide-react'
import { PHOTOGRAPHER_NAV, CLIENT_NAV, ADMIN_NAV } from '@/lib/photographer-nav'
import { signOut } from '@/lib/actions/auth'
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
  setup,
}: {
  name: string
  avatarUrl: string | null
  unread: Unread
  variant: 'photographer' | 'client' | 'admin'
  setup?: { complete: boolean; percent: number } | null
}) {
  const pathname = usePathname()
  const nav = variant === 'admin' ? ADMIN_NAV : variant === 'client' ? CLIENT_NAV : PHOTOGRAPHER_NAV
  const initial = name.trim().charAt(0).toUpperCase() || 'G'
  const showSetup = variant === 'photographer' && setup != null && !setup.complete
  const showSettings = variant !== 'admin'
  const settingsHref = variant === 'client' ? '/client/settings' : '/photographer/settings'
  const roleLabel = variant === 'admin' ? 'Admin' : variant === 'client' ? 'Graduating student' : 'Your account'

  return (
    <aside className="md:w-64 md:shrink-0">
      <div className="rounded-2xl bg-[var(--dash-maroon)] p-4 text-white">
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
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-bold text-white ring-1 ring-white/20"
            >
              {initial}
            </span>
          )}
          <p className="min-w-0 truncate font-bold tracking-[-0.02em]">{name}</p>
        </div>

        <p className="mt-6 px-2 text-xs font-medium uppercase tracking-[0.1em] text-[color:var(--dash-on-dark-2)]">
          {roleLabel}
        </p>
        <nav
          aria-label="Account"
          className="mt-2 flex gap-1 overflow-x-auto md:flex-col md:overflow-visible"
        >
          {nav.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`)
            const count = item.badge ? unread[item.badge] : 0
            const Icon = item.icon
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]',
                  active
                    ? 'bg-[var(--dash-orange)] text-[color:var(--dash-ink)]'
                    : 'text-white hover:bg-white/10',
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

        <div className="mt-3 flex flex-col gap-1 border-t border-white/10 pt-3">
          {showSettings ? (
          <Link
            href={settingsHref}
            aria-current={pathname.startsWith(settingsHref) ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]',
              pathname.startsWith(settingsHref)
                ? 'bg-[var(--dash-orange)] text-[color:var(--dash-ink)]'
                : 'text-white hover:bg-white/10',
            )}
          >
            <Settings className="size-4 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">Settings</span>
          </Link>
          ) : null}
          <form action={signOut}>
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/80 transition-colors duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]"
            >
              <LogOut className="size-4 shrink-0" aria-hidden />
              <span className="whitespace-nowrap">Sign out</span>
            </button>
          </form>
        </div>

        {showSetup ? (
          <Link
            href="/photographer"
            className="mt-3 block rounded-xl bg-white/5 p-3 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-orange)]"
          >
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[color:var(--dash-on-dark-2)]">
              Setup {setup!.percent}%
            </span>
            <span
              role="progressbar"
              aria-valuenow={setup!.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile setup progress"
              className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-white/15"
            >
              <span
                className="block h-full rounded-full bg-[var(--dash-orange)]"
                style={{ width: `${setup!.percent}%` }}
              />
            </span>
          </Link>
        ) : null}
      </div>
    </aside>
  )
}
