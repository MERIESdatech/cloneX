'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { Sidebar, SidebarContent } from '@/components/sidebar'
import { Navbar } from '@/components/navbar'
import { CommandPalette } from '@/components/command-palette'
import { authApi, crawlApi, type User } from '@/lib/api'

export function readNotificationIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem('clonex.readNotifications') || '[]') as string[])
  } catch {
    return new Set()
  }
}

export function markNotificationsRead(ids: string[]) {
  try {
    const current = readNotificationIds()
    ids.forEach((id) => current.add(id))
    localStorage.setItem('clonex.readNotifications', JSON.stringify(Array.from(current)))
  } catch {
    // storage unavailable (private mode) — notifications simply reappear
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = React.useState<User | null>(null)
  const [ready, setReady] = React.useState(false)
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [unread, setUnread] = React.useState(0)

  React.useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      const next = encodeURIComponent(window.location.pathname + window.location.search)
      router.replace(`/login?next=${next}`)
      return
    }
    let alive = true
    authApi
      .me()
      .then((res) => alive && setUser(res.data))
      .catch(() => {})
      .finally(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [router])

  React.useEffect(() => {
    let alive = true
    crawlApi
      .list()
      .then((res) => {
        if (!alive) return
        const read = readNotificationIds()
        const count = res.data.filter(
          (j) => (j.status === 'completed' || j.status === 'failed') && !read.has(j.id),
        ).length
        setUnread(count)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [pathname])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50" role="status" aria-label="Loading workspace">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
          <p className="text-sm text-slate-500">Loading your workspace…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar unreadNotifications={unread} />

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div
            className="absolute inset-0 bg-slate-900/50 animate-fade-in"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 w-72 bg-white shadow-popover animate-fade-in">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent unreadNotifications={unread} onNavigate={() => setMobileNavOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          user={user}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenSearch={() => setPaletteOpen(true)}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
        <footer className="px-4 pb-6 text-center text-xs text-slate-400 sm:px-6 lg:px-8">
          cloneX · Extract templates only from websites you own or are authorized to clone.
        </footer>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
