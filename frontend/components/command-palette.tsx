'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { FolderOpen, CornerDownLeft, Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { projectsApi, type Project } from '@/lib/api'
import { domainOf } from '@/lib/utils'
import { workspaceNav, footerNav } from '@/components/sidebar'
import { cn } from '@/lib/utils'

interface PaletteItem {
  id: string
  label: string
  hint?: string
  href: string
  kind: 'page' | 'project'
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter()
  const [query, setQuery] = React.useState('')
  const [projects, setProjects] = React.useState<Project[]>([])
  const [activeIndex, setActiveIndex] = React.useState(0)
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    projectsApi.list().then((res) => setProjects(res.data)).catch(() => setProjects([]))
    const t = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(t)
  }, [open])

  const items = React.useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase()
    const pages: PaletteItem[] = [
      ...workspaceNav(0).flatMap((s) => s.items),
      ...footerNav.filter((i) => i.href.startsWith('/settings')),
    ].map((item) => ({ id: `page-${item.href}`, label: item.name, href: item.href, kind: 'page' as const }))
    const projectItems: PaletteItem[] = projects.map((p) => ({
      id: `project-${p.id}`,
      label: p.name,
      hint: domainOf(p.source_url),
      href: `/projects/${p.id}`,
      kind: 'project' as const,
    }))
    const all = [...pages, ...projectItems]
    if (!q) return all.slice(0, 10)
    return all.filter((i) => i.label.toLowerCase().includes(q) || (i.hint || '').toLowerCase().includes(q)).slice(0, 10)
  }, [query, projects])

  React.useEffect(() => setActiveIndex(0), [query])

  const go = React.useCallback(
    (item: PaletteItem) => {
      onClose()
      router.push(item.href)
    },
    [onClose, router],
  )

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[10vh]">
      <div className="absolute inset-0 bg-slate-900/50 animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-popover animate-dialog-in"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 px-4">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => Math.min(i + 1, items.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter' && items[activeIndex]) {
                go(items[activeIndex])
              } else if (e.key === 'Escape') {
                onClose()
              }
            }}
            placeholder="Search pages and projects…"
            className="h-12 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            aria-label="Search pages and projects"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-slate-400">
              No results for “{query}”. Try a page name or a project domain.
            </p>
          ) : (
            <ul role="listbox">
              {items.map((item, idx) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => go(item)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                      idx === activeIndex ? 'bg-slate-100 text-slate-900' : 'text-slate-600',
                    )}
                  >
                    {item.kind === 'project' ? (
                      <FolderOpen className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <CornerDownLeft className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.label}</span>
                      {item.hint && <span className="block truncate text-xs text-slate-400">{item.hint}</span>}
                    </span>
                    <span className="text-[11px] uppercase tracking-wide text-slate-300">
                      {item.kind === 'page' ? 'Page' : 'Project'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-center gap-4 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-400">
          <span><kbd className="font-sans font-medium text-slate-500">↑↓</kbd> navigate</span>
          <span><kbd className="font-sans font-medium text-slate-500">↵</kbd> open</span>
          <span><kbd className="font-sans font-medium text-slate-500">esc</kbd> close</span>
        </div>
      </div>
    </div>
  )
}
