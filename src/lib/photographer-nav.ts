import { User, Calendar, Images, MessageSquare, Bell, Wallet, type LucideIcon } from 'lucide-react'

export type AccountNavItem = {
  key: 'profile' | 'calendar' | 'sessions' | 'messages' | 'notifications' | 'earnings'
  href: string
  label: string
  icon: LucideIcon
  // Which unread counter to show as a badge, if any.
  badge?: 'messages' | 'notifications' | 'sessions'
}

// One array drives the sidebar.
export const PHOTOGRAPHER_NAV: AccountNavItem[] = [
  { key: 'profile', href: '/photographer/profile', label: 'Profile', icon: User },
  { key: 'calendar', href: '/photographer/calendar', label: 'Calendar', icon: Calendar },
  { key: 'sessions', href: '/photographer/sessions', label: 'Sessions', icon: Images, badge: 'sessions' },
  { key: 'messages', href: '/photographer/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { key: 'notifications', href: '/photographer/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
  { key: 'earnings', href: '/photographer/earnings', label: 'Earnings', icon: Wallet },
]

// Clients reuse the same shell + components with a smaller nav.
export const CLIENT_NAV: AccountNavItem[] = [
  { key: 'messages', href: '/account/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { key: 'notifications', href: '/account/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
]
