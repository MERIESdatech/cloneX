'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  FolderOpen,
  History,
  ScrollText,
  Bell,
  Settings,
  CircleHelp,
  Globe,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/logo'

export interface NavItem {
  name: string
  href: string
  icon: LucideIcon
  badge?: number
}

export function workspaceNav(unread = 0): { label: string; items: NavItem[] }[] {
  return [
    {
      label: 'Workspace',
      items: [
        { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
        { name: 'Projects', href: '/projects', icon: FolderOpen },
        { name: 'History', href: '/history', icon: History },
      ],
    },
    {
      label: 'Activity',
      items: [
        { name: 'Notifications', href: '/notifications', icon: Bell, badge: unread },
        { name: 'Logs', href: '/logs', icon: ScrollText },
      ],
    },
  ]
}

export const footerNav: NavItem[] = [
  { name: 'Settings', href: '/settings', icon: Settings },
  { name: 'How it works', href: '/#how-it-works', icon: CircleHelp },
  { name: 'Public site', href: '/', icon: Globe },
]

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname()
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
        active
          ? 'bg-slate-100 font-medium text-slate-900'
          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate">{item.name}</span>
      {typeof item.badge === 'number' && item.badge > 0 && (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[11px] font-medium leading-none text-white">
          {item.badge > 99 ? '99+' : item.badge}
        </span>
      )}
    </Link>
  )
}

export function SidebarContent({
  unreadNotifications = 0,
  onNavigate,
}: {
  unreadNotifications?: number
  onNavigate?: () => void
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-2 pt-4">
        <Link href="/dashboard" className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="Workspace">
        {workspaceNav(unreadNotifications).map((section) => (
          <div key={section.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 px-3 py-3">
        <div className="space-y-0.5">
          {footerNav.map((item) => (
            <NavLink key={item.href} item={item} onNavigate={onNavigate} />
          ))}
        </div>
        <p className="px-3 pt-3 text-xs leading-relaxed text-slate-400">
          Only clone sites you own or have permission to clone.
        </p>
      </div>
    </div>
  )
}

export function Sidebar({ unreadNotifications = 0 }: { unreadNotifications?: number }) {
  return (
    <aside className="sticky top-0 z-30 hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
      <SidebarContent unreadNotifications={unreadNotifications} />
    </aside>
  )
}
