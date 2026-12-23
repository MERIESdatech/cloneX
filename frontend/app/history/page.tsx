'use client'

import * as React from 'react'
import Link from 'next/link'
import { ChevronRight, History, Search, TriangleAlert } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { apiErrorMessage, crawlApi, projectsApi, type CrawlJob, type Project } from '@/lib/api'
import { domainOf, formatDate } from '@/lib/utils'

export default function HistoryPage() {
  const [jobs, setJobs] = React.useState<CrawlJob[]>([])
  const [projects, setProjects] = React.useState<Project[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('all')

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [jobsRes, projectsRes] = await Promise.all([
        crawlApi.list(),
        projectsApi.list().catch(() => ({ data: [] as Project[] })),
      ])
      setJobs(jobsRes.data)
      setProjects(projectsRes.data)
      setLoadError('')
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Could not load crawl history.'))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const projectById = React.useMemo(() => {
    const map = new Map<string, Project>()
    projects.forEach((p) => map.set(p.id, p))
    return map
  }, [projects])

  const visible = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return jobs.filter((job) => {
      if (statusFilter !== 'all' && job.status !== statusFilter) return false
      if (!q) return true
      const project = projectById.get(job.project_id)
      const haystack = `${project?.name || ''} ${project?.source_url || ''} ${job.status}`.toLowerCase()
      return haystack.includes(q)
    })
  }, [jobs, search, statusFilter, projectById])

  const summary = React.useMemo(
    () => ({
      total: jobs.length,
      completed: jobs.filter((j) => j.status === 'completed').length,
      failed: jobs.filter((j) => j.status === 'failed').length,
      pages: jobs.reduce((acc, j) => acc + (j.crawled_pages || 0), 0),
    }),
    [jobs],
  )

  return (
    <AppShell>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">History</h1>
      <p className="mt-1 text-sm text-slate-500">
        Every crawl job across your projects — {summary.total} total · {summary.completed} completed · {summary.failed} failed · {summary.pages} pages crawled.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by project or domain…" className="pl-9" aria-label="Search history" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" className="sm:w-48">
          <option value="all">All statuses</option>
          <option value="completed">Completed</option>
          <option value="running">Running</option>
          <option value="queued">Queued</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
          <option value="paused">Paused</option>
        </Select>
      </div>

      {loadError ? (
        <Card className="mt-6">
          <EmptyState icon={TriangleAlert} title="Could not load history" description={loadError}>
            <Button variant="outline" onClick={load}>Try again</Button>
          </EmptyState>
        </Card>
      ) : loading ? (
        <Card className="mt-6 space-y-3 p-5" aria-label="Loading history">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        </Card>
      ) : jobs.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={History} title="No crawl history yet" description="Completed, failed and cancelled jobs will be listed here.">
            <Link href="/projects">
              <Button variant="accent">Go to projects</Button>
            </Link>
          </EmptyState>
        </Card>
      ) : visible.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={Search} title="No jobs match your filters" description="Try a different search term or status.">
            <Button variant="outline" onClick={() => { setSearch(''); setStatusFilter('all') }}>Clear filters</Button>
          </EmptyState>
        </Card>
      ) : (
        <Card className="mt-6">
          <ul className="divide-y divide-slate-100">
            {visible.map((job) => {
              const project = projectById.get(job.project_id)
              return (
                <li key={job.id}>
                  <Link
                    href={`/projects/${job.project_id}`}
                    className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600">
                        {project?.name || 'Project'}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {project ? domainOf(project.source_url) + ' · ' : ''}{formatDate(job.created_at)}
                      </p>
                    </div>
                    <span className="hidden shrink-0 text-sm tabular-nums text-slate-500 sm:block">
                      {job.crawled_pages} pages · {job.downloaded_assets} assets
                    </span>
                    {(job.errors?.length ?? 0) > 0 && (
                      <span className="hidden shrink-0 items-center gap-1 text-xs font-medium text-red-600 sm:inline-flex">
                        <TriangleAlert className="h-3.5 w-3.5" /> {job.errors.length}
                      </span>
                    )}
                    <StatusBadge status={job.status} className="shrink-0" />
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </AppShell>
  )
}
