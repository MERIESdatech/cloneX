'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ChevronDown,
  Download,
  FileArchive,
  FileCode2,
  FolderOpen,
  Globe,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { NewProjectDialog } from '@/components/new-project-dialog'
import { useToast } from '@/components/toast'
import { apiErrorMessage, crawlApi, projectsApi, type Project } from '@/lib/api'
import { domainOf, timeAgo } from '@/lib/utils'

type SortKey = 'newest' | 'oldest' | 'name'
type ViewMode = 'grid' | 'list'

const STATUS_FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'ready', label: 'Ready' },
  { value: 'running', label: 'Running' },
  { value: 'queued', label: 'Queued' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'paused', label: 'Paused' },
]

function DownloadMenu({ project, onDone }: { project: Project; onDone?: () => void }) {
  const toast = useToast()
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState<string | null>(null)

  const download = async (format: 'zip' | 'html') => {
    setBusy(format)
    try {
      const filename = await projectsApi.download(project.id, format, project.name)
      toast.success('Download started.', filename)
      onDone?.()
    } catch (err) {
      toast.error('Download failed.', apiErrorMessage(err, 'The export is not available yet.'))
    } finally {
      setBusy(null)
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} disabled={Boolean(busy)}>
        <Download className="h-3.5 w-3.5" /> Download <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden="true" />
          <div role="menu" className="absolute bottom-full left-0 z-20 mb-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-popover animate-fade-in sm:bottom-auto sm:top-full sm:mt-1.5 sm:mb-0">
            <button type="button" role="menuitem" onClick={() => download('zip')} disabled={Boolean(busy)} className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-50 disabled:opacity-50">
              <FileArchive className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>
                <span className="block text-sm font-medium text-slate-900">Project ZIP</span>
                <span className="block text-xs text-slate-400">Pages, assets, README and package.json</span>
              </span>
            </button>
            <button type="button" role="menuitem" onClick={() => download('html')} disabled={Boolean(busy)} className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-50 disabled:opacity-50">
              <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span>
                <span className="block text-sm font-medium text-slate-900">Single HTML file</span>
                <span className="block text-xs text-slate-400">Homepage only, references local assets</span>
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default function ProjectsPage() {
  const toast = useToast()
  const [projects, setProjects] = React.useState<Project[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [sort, setSort] = React.useState<SortKey>('newest')
  const [view, setView] = React.useState<ViewMode>('grid')
  const [deleteTarget, setDeleteTarget] = React.useState<Project | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [rerunningId, setRerunningId] = React.useState<string | null>(null)

  const load = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await projectsApi.list()
      setProjects(res.data)
      setLoadError('')
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Could not load your projects.'))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const hasRunning = projects.some((p) => p.status === 'running' || p.status === 'queued')
  React.useEffect(() => {
    if (!hasRunning) return
    const interval = window.setInterval(() => load(true), 5000)
    return () => window.clearInterval(interval)
  }, [hasRunning, load])

  const visible = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!q) return true
      return p.name.toLowerCase().includes(q) || domainOf(p.source_url).toLowerCase().includes(q) || p.source_url.toLowerCase().includes(q)
    })
    const sorted = [...filtered]
    if (sort === 'newest') sorted.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    if (sort === 'oldest') sorted.sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name))
    return sorted
  }, [projects, search, statusFilter, sort])

  const hasFilters = search.trim() !== '' || statusFilter !== 'all'

  const rerun = async (project: Project) => {
    setRerunningId(project.id)
    try {
      await crawlApi.start(project.id, { max_depth: 3, max_pages: 50, respect_robots: true })
      toast.success('Crawl restarted.', project.name)
      load(true)
    } catch (err) {
      toast.error('Could not restart the crawl.', apiErrorMessage(err))
    } finally {
      setRerunningId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await projectsApi.delete(deleteTarget.id)
      toast.success('Project deleted.', deleteTarget.name)
      setDeleteTarget(null)
      load(true)
    } catch (err) {
      toast.error('Could not delete the project.', apiErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const renderActions = (project: Project) => (
    <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
      <Link href={`/projects/${project.id}`}>
        <Button variant="outline" size="sm">Open</Button>
      </Link>
      {project.status === 'ready' && <DownloadMenu project={project} />}
      {(project.status === 'ready' || project.status === 'failed' || project.status === 'pending') && (
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700"
          onClick={() => rerun(project)}
          isLoading={rerunningId === project.id}
        >
          <Play className="h-3.5 w-3.5" /> Re-run
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="ml-auto h-8 w-8 text-slate-400 hover:bg-red-50 hover:text-red-600"
        onClick={() => setDeleteTarget(project)}
        aria-label={`Delete ${project.name}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )

  return (
    <AppShell>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            {loading ? 'Loading…' : `${visible.length} of ${projects.length} project${projects.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <Button variant="accent" className="gap-2 self-start sm:self-auto" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" /> New project
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or domain…"
            className="pl-9 pr-9"
            aria-label="Search projects"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:w-80 lg:w-auto">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" className="lg:w-44">
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort projects" className="lg:w-40">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
          </Select>
        </div>
        <div className="flex items-center gap-1 self-start lg:self-auto" role="group" aria-label="View mode">
          <Button variant={view === 'grid' ? 'secondary' : 'ghost'} size="icon" onClick={() => setView('grid')} aria-label="Grid view" aria-pressed={view === 'grid'}>
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button variant={view === 'list' ? 'secondary' : 'ghost'} size="icon" onClick={() => setView('list')} aria-label="List view" aria-pressed={view === 'list'}>
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {loadError ? (
        <Card className="mt-6">
          <EmptyState icon={TriangleAlert} title="Could not load projects" description={loadError}>
            <Button variant="outline" onClick={() => load()}>Try again</Button>
          </EmptyState>
        </Card>
      ) : loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading projects">
          {[0, 1, 2].map((i) => (
            <Card key={i}><CardContent className="space-y-3 p-5"><Skeleton className="h-10 w-10" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-9 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={FolderOpen}
            title="No projects yet"
            description="Create a project to crawl a website you own and generate an editable template."
          >
            <Button variant="accent" onClick={() => setDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Create your first project
            </Button>
          </EmptyState>
        </Card>
      ) : visible.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={Search}
            title="No projects match your filters"
            description="Try a different search term or status filter."
          >
            {hasFilters && (
              <Button variant="outline" onClick={() => { setSearch(''); setStatusFilter('all') }}>
                Clear filters
              </Button>
            )}
          </EmptyState>
        </Card>
      ) : view === 'grid' ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((project) => (
            <Card key={project.id} className="flex flex-col transition-shadow hover:shadow-popover">
              <CardContent className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Globe className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <StatusBadge status={project.status} />
                </div>
                <Link href={`/projects/${project.id}`} className="group mt-4 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded">
                  <h2 className="truncate text-base font-semibold text-slate-900 group-hover:text-indigo-600">{project.name}</h2>
                  <p className="truncate text-sm text-slate-400">{domainOf(project.source_url)}</p>
                </Link>
                <p className="mt-3 text-xs text-slate-400">
                  Created {timeAgo(project.created_at)}
                  {typeof project.stats?.pages === 'number' && <> · {project.stats.pages} pages</>}
                  {typeof project.stats?.assets === 'number' && <> · {project.stats.assets} assets</>}
                </p>
                <div className="mt-auto pt-4">
                  <div className="border-t border-slate-100 pt-4">
                    {renderActions(project)}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="mt-6">
          <ul className="divide-y divide-slate-100">
            {visible.map((project) => (
              <li key={project.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/projects/${project.id}`} className="block truncate font-medium text-slate-900 hover:text-indigo-600">
                    {project.name}
                  </Link>
                  <p className="truncate text-sm text-slate-400">
                    {domainOf(project.source_url)} · {timeAgo(project.created_at)}
                  </p>
                </div>
                <StatusBadge status={project.status} className="self-start sm:self-auto" />
                {renderActions(project)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <NewProjectDialog open={dialogOpen} onOpenChange={setDialogOpen} onCreated={() => load(true)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this project?"
        description={deleteTarget ? `“${deleteTarget.name}” and its downloaded files will be permanently removed. This cannot be undone.` : ''}
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </AppShell>
  )
}
