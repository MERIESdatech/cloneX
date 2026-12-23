'use client'

import * as React from 'react'
import Link from 'next/link'
import { CheckCircle2, Copy, ScrollText, Search, TriangleAlert } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { useToast } from '@/components/toast'
import { apiErrorMessage, crawlApi, projectsApi, type CrawlJob, type Project } from '@/lib/api'
import { formatDate } from '@/lib/utils'

interface LogEntry {
  key: string
  jobId: string
  projectId: string
  projectName: string
  status: string
  time: string
  kind: 'error' | 'log'
  message: string
}

export default function LogsPage() {
  const toast = useToast()
  const [jobs, setJobs] = React.useState<CrawlJob[]>([])
  const [projects, setProjects] = React.useState<Project[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [kindFilter, setKindFilter] = React.useState<'all' | 'error' | 'log'>('all')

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
      setLoadError(apiErrorMessage(err, 'Could not load logs.'))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const entries = React.useMemo<LogEntry[]>(() => {
    const nameById = new Map(projects.map((p) => [p.id, p.name]))
    const out: LogEntry[] = []
    jobs.forEach((job) => {
      ;(job.errors || []).forEach((message, i) =>
        out.push({
          key: `${job.id}-e-${i}`,
          jobId: job.id,
          projectId: job.project_id,
          projectName: nameById.get(job.project_id) || 'Project',
          status: job.status,
          time: job.updated_at || job.created_at,
          kind: 'error',
          message,
        }),
      )
      ;(job.logs || []).forEach((message, i) =>
        out.push({
          key: `${job.id}-l-${i}`,
          jobId: job.id,
          projectId: job.project_id,
          projectName: nameById.get(job.project_id) || 'Project',
          status: job.status,
          time: job.updated_at || job.created_at,
          kind: 'log',
          message,
        }),
      )
    })
    return out.sort((a, b) => +new Date(b.time) - +new Date(a.time))
  }, [jobs, projects])

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((e) => {
      if (kindFilter !== 'all' && e.kind !== kindFilter) return false
      if (!q) return true
      return e.message.toLowerCase().includes(q) || e.projectName.toLowerCase().includes(q)
    })
  }, [entries, query, kindFilter])

  const errorCount = entries.filter((e) => e.kind === 'error').length

  const copyVisible = async () => {
    const text = visible.map((e) => `[${formatDate(e.time)}] [${e.kind}] ${e.projectName}: ${e.message}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Logs copied to clipboard.', `${visible.length} lines`)
    } catch {
      toast.error('Could not copy logs in this browser.')
    }
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Logs</h1>
          <p className="mt-1 text-sm text-slate-500">
            {loading ? 'Loading…' : `${entries.length} lines across ${jobs.length} jobs · ${errorCount} errors`}
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5 self-start sm:self-auto" onClick={copyVisible} disabled={loading || visible.length === 0}>
          <Copy className="h-3.5 w-3.5" /> Copy visible logs
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search log lines or projects…" className="pl-9" aria-label="Search logs" />
        </div>
        <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as 'all' | 'error' | 'log')} aria-label="Filter by type" className="sm:w-44">
          <option value="all">All lines</option>
          <option value="error">Errors only</option>
          <option value="log">Log output only</option>
        </Select>
      </div>

      {loadError ? (
        <Card className="mt-6">
          <EmptyState icon={TriangleAlert} title="Could not load logs" description={loadError}>
            <Button variant="outline" onClick={load}>Try again</Button>
          </EmptyState>
        </Card>
      ) : loading ? (
        <div className="mt-6 space-y-3" aria-label="Loading logs">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : entries.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={CheckCircle2} title="Nothing to report" description="No crawl has produced log output or errors yet. When a job runs into trouble, it will show up here with its project attached." />
        </Card>
      ) : visible.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={Search} title="No lines match" description="Try a shorter search term or a different filter.">
            <Button variant="outline" onClick={() => { setQuery(''); setKindFilter('all') }}>Clear filters</Button>
          </EmptyState>
        </Card>
      ) : (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-slate-400" aria-hidden="true" /> Crawl output
            </CardTitle>
            <CardDescription>Newest first. Error lines are highlighted; open a project for its full job history.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {visible.map((entry) => (
                <li
                  key={entry.key}
                  className={
                    entry.kind === 'error'
                      ? 'rounded-lg border border-red-200 bg-red-50 px-4 py-3'
                      : 'rounded-lg border border-slate-200 bg-slate-50 px-4 py-3'
                  }
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Link href={`/projects/${entry.projectId}`} className="font-medium text-slate-900 hover:text-indigo-600">
                      {entry.projectName}
                    </Link>
                    <StatusBadge status={entry.status} />
                    <span className={entry.kind === 'error' ? 'font-medium text-red-600' : 'text-slate-400'}>
                      {entry.kind === 'error' ? 'Error' : 'Log'}
                    </span>
                    <span className="ml-auto tabular-nums text-slate-400">{formatDate(entry.time)}</span>
                  </div>
                  <p className={`mt-1.5 break-words font-mono text-xs leading-relaxed ${entry.kind === 'error' ? 'text-red-700' : 'text-slate-600'}`}>
                    {entry.message}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </AppShell>
  )
}
