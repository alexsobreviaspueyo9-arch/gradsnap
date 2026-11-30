import { User, Calendar, MessageSquare, Bell, type LucideIcon } from 'lucide-react'

export type AccountNavItem = {
  key: 'profile' | 'calendar' | 'messages' | 'notifications'
  href: string
  label: string
  icon: LucideIcon
  // Which unread counter to show as a badge, if any.
  badge?: 'messages' | 'notifications'
}

// One array drives the sidebar. Add an "Earnings" item here later — nothing else
// needs to change.
export const PHOTOGRAPHER_NAV: AccountNavItem[] = [
  { key: 'profile', href: '/photographer/profile', label: 'Profile', icon: User },
  { key: 'calendar', href: '/photographer/calendar', label: 'Calendar', icon: Calendar },
  { key: 'messages', href: '/photographer/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { key: 'notifications', href: '/photographer/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
]

// Clients reuse the same shell + components with a smaller nav.
export const CLIENT_NAV: AccountNavItem[] = [
  { key: 'messages', href: '/account/messages', label: 'Messages', icon: MessageSquare, badge: 'messages' },
  { key: 'notifications', href: '/account/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
]
