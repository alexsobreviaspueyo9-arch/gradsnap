import { Home, User, Calendar, Images, MessageSquare, Bell, Wallet, type LucideIcon } from 'lucide-react'

export type AccountNavItem = {
  key: 'home' | 'profile' | 'calendar' | 'sessions' | 'messages' | 'notifications' | 'earnings'
  href: string
  label: string
  icon: LucideIcon
  // Which unread counter to show as a badge, if any.
  badge?: 'messages' | 'notifications' | 'sessions'
  // Exact-match active state (so Home isn't active on every /photographer/* page).
  exact?: boolean
}

// One array drives the sidebar.
export const PHOTOGRAPHER_NAV: AccountNavItem[] = [
  { key: 'home', href: '/photographer', label: 'Home', icon: Home, exact: true },
  { key: 'profile', href: '/photographer/profile', label: 'Profile', icon: User },
  { key: 'calendar', href: '/photographer/calendar', label: 'Calendar', icon: Calendar },
  { key: 'sessions', href: '/photographer/sessions', label: 'Sessions', icon: Images, badge: 'sessions' },
  { key: 'messages', href: '/photographer/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { key: 'notifications', href: '/photographer/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
  { key: 'earnings', href: '/photographer/earnings', label: 'Earnings', icon: Wallet },
]

// Clients reuse the same shell + components. Their home is the calendar.
export const CLIENT_NAV: AccountNavItem[] = [
  { key: 'calendar', href: '/client/calendar', label: 'Calendar', icon: Calendar },
  { key: 'profile', href: '/client/profile', label: 'Profile', icon: User },
  { key: 'messages', href: '/client/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { key: 'sessions', href: '/client/sessions', label: 'Sessions', icon: Images, badge: 'sessions' },
]
