'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Circle,
  FolderOpen,
  Globe,
  Layers,
  Plus,
  Rocket,
  TriangleAlert,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/empty-state'
import { StatsCard } from '@/components/stats-card'
import { StatusBadge } from '@/components/status-badge'
import { NewProjectDialog } from '@/components/new-project-dialog'
import { useToast } from '@/components/toast'
import { apiErrorMessage, authApi, crawlApi, projectsApi, type CrawlJob, type Project, type User } from '@/lib/api'
import { ACTIVE_JOB_STATUSES, domainOf, formatNumber, normalizeUrlInput, timeAgo } from '@/lib/utils'

export default function DashboardPage() {
  const router = useRouter()
  const toast = useToast()
  const [user, setUser] = React.useState<User | null>(null)
  const [projects, setProjects] = React.useState<Project[]>([])
  const [jobs, setJobs] = React.useState<CrawlJob[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [quickUrl, setQuickUrl] = React.useState('')
  const [quickError, setQuickError] = React.useState('')

  const load = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [meRes, projectsRes, jobsRes] = await Promise.all([
        authApi.me().catch(() => null),
        projectsApi.list(),
        crawlApi.list(),
      ])
      if (meRes) setUser(meRes.data)
      setProjects(projectsRes.data)
      setJobs(jobsRes.data)
      setLoadError('')
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Could not load your workspace.'))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const activeJobs = jobs.filter((j) => ACTIVE_JOB_STATUSES.includes(j.status))
  const hasActive = activeJobs.length > 0

  React.useEffect(() => {
    if (!hasActive) return
    const interval = window.setInterval(() => load(true), 5000)
    return () => window.clearInterval(interval)
  }, [hasActive, load])

  const projectNameById = React.useMemo(() => {
    const map = new Map<string, string>()
    projects.forEach((p) => map.set(p.id, p.name))
    return map
  }, [projects])

  const stats = {
    total: projects.length,
    ready: projects.filter((p) => p.status === 'ready').length,
    crawling: activeJobs.length,
    pages: jobs.reduce((acc, j) => acc + (j.crawled_pages || 0), 0),
  }

  const failedRecent = jobs.filter((j) => j.status === 'failed').slice(0, 3)

  const greeting = React.useMemo(() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  }, [])

  const firstName = user?.full_name?.split(/\s+/)[0]

  const openQuickClone = (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = normalizeUrlInput(quickUrl)
    if (!normalized.url) {
      setQuickError(normalized.error || 'Enter a valid URL.')
      return
    }
    setQuickError('')
    setDialogOpen(true)
  }

  const checklist = [
    { label: 'Create your account', done: true },
    { label: 'Create your first clone project', done: projects.length > 0, href: '/projects' },
    { label: 'Wait for the crawl to finish', done: projects.some((p) => p.status === 'ready') },
    { label: 'Preview and download the ZIP', done: projects.some((p) => p.status === 'ready') },
  ]

  return (
    <AppShell>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {greeting}{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is what is happening across your clone projects.
          </p>
        </div>
        <Button variant="accent" className="gap-2 self-start sm:self-auto" onClick={() => { setQuickUrl(''); setDialogOpen(true) }}>
          <Plus className="h-4 w-4" /> New project
        </Button>
      </div>

      <Card className="mt-6">
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={openQuickClone} noValidate>
            <label htmlFor="quick-url" className="text-sm font-medium text-slate-900">
              Clone a website you own or administer
            </label>
            <p className="mt-1 text-xs text-slate-500">
              Paste a URL to start — you will confirm crawl options before anything runs.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input
                id="quick-url"
                type="url"
                inputMode="url"
                value={quickUrl}
                onChange={(e) => { setQuickUrl(e.target.value); setQuickError('') }}
                placeholder="https://your-website.com"
                aria-invalid={Boolean(quickError)}
                aria-describedby={quickError ? 'quick-url-error' : undefined}
                autoComplete="off"
              />
              <Button type="submit" variant="accent" className="shrink-0 gap-2">
                <Rocket className="h-4 w-4" /> Start clone
              </Button>
            </div>
            {quickError && (
              <p id="quick-url-error" role="alert" className="mt-2 text-xs text-red-600">{quickError}</p>
            )}
          </form>
        </CardContent>
      </Card>

      {loadError ? (
        <Card className="mt-6">
          <EmptyState
            icon={TriangleAlert}
            title="Could not load your workspace"
            description={loadError}
          >
            <Button variant="outline" onClick={() => load()}>Try again</Button>
          </EmptyState>
        </Card>
      ) : loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Loading statistics">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i}><CardContent className="p-5"><Skeleton className="h-16 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard title="Total projects" value={formatNumber(stats.total)} icon={FolderOpen} description="All sites in this workspace" />
            <StatsCard title="Ready exports" value={formatNumber(stats.ready)} icon={Globe} description="Templates ready to download" />
            <StatsCard title="Active jobs" value={formatNumber(stats.crawling)} icon={Layers} description={stats.crawling ? 'Crawls running right now' : 'No crawls running'} />
            <StatsCard title="Pages crawled" value={formatNumber(stats.pages)} icon={CheckCircle2} description="Across all finished and running jobs" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-start justify-between">
                <div>
                  <CardTitle>Recent projects</CardTitle>
                  <CardDescription>Your latest clone projects, newest first.</CardDescription>
                </div>
                {projects.length > 0 && (
                  <Link href="/projects" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500">
                    View all <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                {projects.length === 0 ? (
                  <EmptyState
                    icon={FolderOpen}
                    title="No projects yet"
                    description="Create your first project to crawl a website you own and turn it into an editable template."
                  >
                    <Button variant="accent" onClick={() => setDialogOpen(true)} className="gap-2">
                      <Plus className="h-4 w-4" /> Create your first project
                    </Button>
                  </EmptyState>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {projects.slice(0, 5).map((project) => (
                      <li key={project.id}>
                        <Link
                          href={`/projects/${project.id}`}
                          className="group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600">
                            <Globe className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-900">{project.name}</span>
                            <span className="block truncate text-xs text-slate-400">
                              {domainOf(project.source_url)} · {timeAgo(project.created_at)}
                            </span>
                          </span>
                          <StatusBadge status={project.status} className="hidden sm:inline-flex" />
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Active jobs</CardTitle>
                  <CardDescription>Live crawl progress, refreshed automatically.</CardDescription>
                </CardHeader>
                <CardContent>
                  {activeJobs.length === 0 ? (
                    <p className="py-4 text-center text-sm text-slate-400">No crawls are running.</p>
                  ) : (
                    <div className="space-y-5">
                      {activeJobs.slice(0, 5).map((job) => (
                        <div key={job.id} className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <Link href={`/projects/${job.project_id}`} className="truncate font-medium text-slate-900 hover:text-indigo-600">
                              {projectNameById.get(job.project_id) || 'Project'}
                            </Link>
                            <span className="shrink-0 tabular-nums text-slate-500">{job.progress}%</span>
                          </div>
                          <Progress value={job.progress} />
                          <p className="text-xs tabular-nums text-slate-400">
                            {job.crawled_pages} / {job.total_pages || '—'} pages · {job.downloaded_assets} assets
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {projects.length === 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Getting started</CardTitle>
                    <CardDescription>Your first clone in four steps.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {checklist.map((step) => (
                        <li key={step.label} className="flex items-start gap-2.5 text-sm">
                          {step.done ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                          )}
                          <span className={step.done ? 'text-slate-400 line-through' : 'text-slate-700'}>{step.label}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ) : failedRecent.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Needs attention</CardTitle>
                    <CardDescription>Recent failed crawls.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5">
                      {failedRecent.map((job) => (
                        <li key={job.id} className="flex items-center gap-2.5 text-sm">
                          <TriangleAlert className="h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
                          <Link href={`/projects/${job.project_id}`} className="truncate text-slate-700 hover:text-indigo-600">
                            {projectNameById.get(job.project_id) || 'Project'}
                          </Link>
                          <span className="ml-auto shrink-0 text-xs text-slate-400">{timeAgo(job.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                    <Link href="/logs" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500">
                      View error logs <ArrowRight className="h-4 w-4" />
                    </Link>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>
        </>
      )}

      <NewProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialUrl={quickUrl}
        onCreated={(project) => {
          setQuickUrl('')
          load(true)
          toast.info('Opening your project…')
          router.push(`/projects/${project.id}`)
        }}
      />
    </AppShell>
  )
}
