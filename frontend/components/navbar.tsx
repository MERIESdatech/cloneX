'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, LogOut, Menu, Search, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { healthApi, type User } from '@/lib/api'
import { cn, initialsOf } from '@/lib/utils'

interface NavbarProps {
  user?: User | null
  onOpenMobileNav?: () => void
  onOpenSearch?: () => void
}

export function Navbar({ user: userProp, onOpenMobileNav, onOpenSearch }: NavbarProps) {
  const router = useRouter()
  const [healthy, setHealthy] = React.useState<boolean | null>(null)
  const [fetchedUser, setFetchedUser] = React.useState<User | null>(null)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const menuRef = React.useRef<HTMLDivElement>(null)
  // Legacy callers without the app shell render the navbar standalone.
  const user = userProp !== undefined ? userProp : fetchedUser

  React.useEffect(() => {
    if (userProp !== undefined) return
    let alive = true
    import('@/lib/api')
      .then(({ authApi }) => authApi.me())
      .then((res) => alive && setFetchedUser(res.data))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [userProp])

  React.useEffect(() => {
    let alive = true
    const probe = () => healthApi.check().then((ok) => alive && setHealthy(ok))
    probe()
    const interval = window.setInterval(probe, 30000)
    return () => {
      alive = false
      window.clearInterval(interval)
    }
  }, [])

  React.useEffect(() => {
    if (!menuOpen) return
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [menuOpen])

  const logout = () => {
    localStorage.removeItem('token')
    router.push('/login')
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05070c]/80 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
        {onOpenMobileNav && (
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2 lg:hidden"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}

        <button
          type="button"
          onClick={onOpenSearch}
          disabled={!onOpenSearch}
          className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-left text-sm text-slate-500 transition-colors hover:border-white/15 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:flex"
          aria-label="Search projects and pages"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">Search…</span>
          <kbd className="hidden rounded border border-white/10 bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 md:inline-block">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <span
            className="hidden items-center gap-1.5 text-xs text-slate-400 sm:inline-flex"
            title={healthy === null ? 'Checking API…' : healthy ? 'API reachable' : 'API unreachable'}
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                healthy === null && 'bg-white/20',
                healthy === true && 'bg-emerald-500/100',
                healthy === false && 'bg-red-500/100',
              )}
            />
            <span className="hidden md:inline">{healthy === null ? 'API…' : healthy ? 'API online' : 'API offline'}</span>
          </span>

          {user && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                  {initialsOf(user.full_name || user.email)}
                </span>
                <span className="hidden max-w-[160px] truncate text-left sm:block">
                  <span className="block text-sm font-medium leading-tight text-white">
                    {user.full_name || 'Workspace'}
                  </span>
                  <span className="block truncate text-xs leading-tight text-slate-500">{user.email}</span>
                </span>
                <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-1.5 w-56 rounded-xl border border-white/10 bg-slate-900 p-1.5 shadow-popover animate-fade-in"
                >
                  <div className="border-b border-white/10 px-3 py-2">
                    <p className="truncate text-sm font-medium text-white">{user.full_name || 'Signed in'}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/[0.03]"
                  >
                    <Settings className="h-4 w-4 text-slate-500" /> Account settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-300 transition-colors hover:bg-white/[0.03]"
                  >
                    <LogOut className="h-4 w-4 text-slate-500" /> Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
