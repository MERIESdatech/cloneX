'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Monitor,
  Pause,
  Pencil,
  Play,
  RotateCw,
  Smartphone,
  TriangleAlert,
  X,
  CircleX,
} from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { StatsCard } from '@/components/stats-card'
import { DownloadMenu } from '@/components/download-menu'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { loadPreferences } from '@/components/new-project-dialog'
import { useToast } from '@/components/toast'
import { apiErrorMessage, crawlApi, projectsApi, type CrawlJob, type Project } from '@/lib/api'
import { cn, domainOf, formatDate, timeAgo } from '@/lib/utils'

type Device = 'desktop' | 'mobile'

function PreviewFrame({
  src,
  title,
  urlLabel,
  device,
  frameKey,
}: {
  src: string
  title: string
  urlLabel: string
  device: Device
  frameKey: number
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <span className="text-sm font-medium text-slate-900">{title}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{urlLabel}</span>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500"
        >
          Open <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
      <div className="flex justify-center bg-slate-100 p-3 sm:p-4">
        <div
          className={cn(
            'w-full overflow-hidden rounded-lg border border-slate-300 bg-white shadow-card transition-all',
            device === 'mobile' ? 'max-w-[390px]' : 'max-w-none',
          )}
        >
          <iframe
            key={frameKey}
            src={src}
            title={title}
            className="h-[540px] w-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms"
          />
        </div>
      </div>
    </Card>
  )
}

export default function ProjectDetailPage() {
  const { id } = useParams() as { id: string }
  const toast = useToast()
  const [project, setProject] = React.useState<Project | null>(null)
  const [jobs, setJobs] = React.useState<CrawlJob[]>([])
  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [tab, setTab] = React.useState('preview')
  const [device, setDevice] = React.useState<Device>('desktop')
  const [frameKey, setFrameKey] = React.useState(0)
  const [selectedJobId, setSelectedJobId] = React.useState<string | null>(null)
  const [logQuery, setLogQuery] = React.useState('')
  const [editingName, setEditingName] = React.useState(false)
  const [nameDraft, setNameDraft] = React.useState('')
  const [savingName, setSavingName] = React.useState(false)
  const [actionBusy, setActionBusy] = React.useState<string | null>(null)
  const [cancelOpen, setCancelOpen] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const [projectRes, jobsRes] = await Promise.all([projectsApi.get(id), crawlApi.list()])
      setProject(projectRes.data)
      setJobs(jobsRes.data.filter((j) => j.project_id === id))
      setNotFound(false)
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      if (status === 404) setNotFound(true)
    } finally {
      setLoading(false)
    }
  }, [id])

  React.useEffect(() => {
    load()
  }, [load])

  const latestJob = jobs[0]
  const isActive = latestJob && (latestJob.status === 'running' || latestJob.status === 'queued')

  React.useEffect(() => {
    if (!isActive) return
    const interval = window.setInterval(load, 3000)
    return () => window.clearInterval(interval)
  }, [isActive, load])

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? latestJob

  const runAction = async (kind: 'start' | 'pause' | 'resume' | 'cancel') => {
    if (!latestJob && kind !== 'start') return
    setActionBusy(kind)
    try {
      if (kind === 'start') {
        const prefs = loadPreferences()
        const optionsByPreset: Record<string, { max_depth: number; max_pages: number }> = {
          quick: { max_depth: 2, max_pages: 20 },
          standard: { max_depth: 3, max_pages: 50 },
          deep: { max_depth: 5, max_pages: 150 },
        }
        const preset = optionsByPreset[prefs.presetId] ?? optionsByPreset.standard
        await crawlApi.start(id, { ...preset, respect_robots: prefs.respectRobots })
        toast.success('Crawl started.')
      } else if (kind === 'pause') {
        await crawlApi.pause(latestJob.id)
        toast.success('Crawl paused.')
      } else if (kind === 'resume') {
        await crawlApi.resume(latestJob.id)
        toast.success('Crawl resumed.')
      } else {
        await crawlApi.cancel(latestJob.id)
        toast.success('Crawl cancelled.')
        setCancelOpen(false)
      }
      await load()
    } catch (err) {
      toast.error('Action failed.', apiErrorMessage(err))
    } finally {
      setActionBusy(null)
    }
  }

  const saveName = async () => {
    if (!project) return
    const name = nameDraft.trim()
    if (!name || name === project.name) {
      setEditingName(false)
      return
    }
    setSavingName(true)
    try {
      const res = await projectsApi.update(project.id, { name })
      setProject(res.data)
      setEditingName(false)
      toast.success('Project renamed.', name)
    } catch (err) {
      toast.error('Could not rename the project.', apiErrorMessage(err))
    } finally {
      setSavingName(false)
    }
  }

  const copyLogs = async () => {
    if (!selectedJob) return
    const text = [
      ...selectedJob.logs.map((l) => `[log] ${l}`),
      ...selectedJob.errors.map((e) => `[error] ${e}`),
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Logs copied to clipboard.')
    } catch {
      toast.error('Could not copy logs in this browser.')
    }
  }

  const headerActions = project && (
    <div className="flex flex-wrap items-center gap-2">
      {project.status === 'ready' && <DownloadMenu project={project} align="right" />}
      {latestJob?.status === 'running' && (
        <Button variant="outline" onClick={() => runAction('pause')} isLoading={actionBusy === 'pause'}>
          <Pause className="h-4 w-4" /> Pause
        </Button>
      )}
      {latestJob?.status === 'paused' && (
        <Button variant="accent" onClick={() => runAction('resume')} isLoading={actionBusy === 'resume'}>
          <Play className="h-4 w-4" /> Resume
        </Button>
      )}
      {(latestJob?.status === 'running' || latestJob?.status === 'queued') && (
        <Button variant="destructive" onClick={() => setCancelOpen(true)}>
          <CircleX className="h-4 w-4" /> Cancel
        </Button>
      )}
      {!isActive && latestJob?.status !== 'paused' && (
        <Button variant="accent" className="gap-2" onClick={() => runAction('start')} isLoading={actionBusy === 'start'}>
          <Play className="h-4 w-4" /> {latestJob ? 'Re-run crawl' : 'Start crawl'}
        </Button>
      )}
    </div>
  )

  const filteredLogs = React.useMemo(() => {
    if (!selectedJob) return { logs: [] as string[], errors: [] as string[] }
    const q = logQuery.trim().toLowerCase()
    const matches = (line: string) => !q || line.toLowerCase().includes(q)
    return {
      logs: (selectedJob.logs || []).filter(matches),
      errors: (selectedJob.errors || []).filter(matches),
    }
  }, [selectedJob, logQuery])

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4" aria-label="Loading project">
          <Skeleton className="h-9 w-64" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </AppShell>
    )
  }

  if (notFound || !project) {
    return (
      <AppShell>
        <Card>
          <EmptyState
            icon={FolderOpen}
            title="Project not found"
            description="This project may have been deleted, or the link is wrong."
          >
            <Link href="/projects">
              <Button variant="outline" className="gap-2"><ArrowLeft className="h-4 w-4" /> Back to projects</Button>
            </Link>
          </EmptyState>
        </Card>
      </AppShell>
    )
  }

  const stats = project.stats || {}
  const generatedSrc = projectsApi.previewUrl(project.id)
  const isReady = project.status === 'ready'

  return (
    <AppShell>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Link href="/projects" className="mt-0.5 shrink-0">
            <Button variant="ghost" size="icon" aria-label="Back to projects">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="min-w-0">
            {editingName ? (
              <div className="flex items-center gap-2">
                <Input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveName()
                    if (e.key === 'Escape') setEditingName(false)
                  }}
                  autoFocus
                  aria-label="Project name"
                  className="h-9 max-w-xs"
                />
                <Button size="sm" variant="accent" onClick={saveName} isLoading={savingName} aria-label="Save name">
                  <Check className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingName(false)} aria-label="Cancel rename">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">{project.name}</h1>
                <button
                  type="button"
                  onClick={() => { setNameDraft(project.name); setEditingName(true) }}
                  className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  aria-label="Rename project"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <StatusBadge status={project.status} />
              </div>
            )}
            <p className="mt-1 truncate text-sm text-slate-500">
              {domainOf(project.source_url)} · created {formatDate(project.created_at)}
            </p>
          </div>
        </div>
        {headerActions}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard title="Pages captured" value={typeof stats.pages === 'number' ? stats.pages : latestJob?.crawled_pages ?? 0} icon={Globe} description="Pages in the exported template" />
        <StatsCard title="Assets downloaded" value={latestJob?.downloaded_assets ?? stats.assets ?? 0} icon={ImageIcon} description="CSS, JS, images and fonts" />
        <StatsCard title="Crawl progress" value={`${latestJob?.progress ?? 0}%`} icon={FileCode2} description={latestJob ? `Job ${latestJob.status}, started ${timeAgo(latestJob.created_at)}` : 'No crawl yet'} />
        <StatsCard title="Errors" value={latestJob?.errors?.length ?? stats.errors ?? 0} icon={TriangleAlert} description="See the Activity tab for details" />
      </div>

      {latestJob && (
        <Card className="mt-6">
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Latest crawl</CardTitle>
              <CardDescription>
                Started {formatDate(latestJob.created_at)}
                {isActive ? ' · updating live' : ''}
              </CardDescription>
            </div>
            <StatusBadge status={latestJob.status} />
          </CardHeader>
          <CardContent>
            <Progress value={latestJob.progress} />
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-slate-400">Pages</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                  {latestJob.crawled_pages} / {latestJob.total_pages || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Assets</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-900">{latestJob.downloaded_assets}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Progress</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-900">{latestJob.progress}%</dd>
              </div>
              <div>
                <dt className="text-slate-400">Errors</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-900">{latestJob.errors?.length ?? 0}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab} className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="jobs">Job history ({jobs.length})</TabsTrigger>
          </TabsList>
          {tab === 'preview' && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Preview device">
                <Button variant={device === 'desktop' ? 'secondary' : 'ghost'} size="sm" className="h-7 gap-1.5 px-2.5" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'}>
                  <Monitor className="h-3.5 w-3.5" /> Desktop
                </Button>
                <Button variant={device === 'mobile' ? 'secondary' : 'ghost'} size="sm" className="h-7 gap-1.5 px-2.5" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'}>
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </Button>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setFrameKey((k) => k + 1)}>
                <RotateCw className="h-3.5 w-3.5" /> Reload
              </Button>
            </div>
          )}
        </div>

        <TabsContent value="preview">
          {isReady ? (
            <>
              <div className="grid items-start gap-4 xl:grid-cols-2">
                <PreviewFrame src={project.source_url} title="Original site" urlLabel={project.source_url} device={device} frameKey={frameKey} />
                <PreviewFrame src={generatedSrc} title="Generated template" urlLabel={`${domainOf(project.source_url)} — local export`} device={device} frameKey={frameKey} />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Some websites refuse to be embedded (X-Frame-Options / CSP). If the original stays blank,
                use “Open” above it — the generated template always previews from your export.
              </p>
            </>
          ) : (
            <Card>
              <EmptyState
                icon={Globe}
                title="Preview is not ready yet"
                description={latestJob && isActive ? 'The crawl is still running. The generated template will appear here when it finishes.' : 'Start a crawl to generate a previewable template of this site.'}
              >
                {!isActive && latestJob?.status !== 'paused' && (
                  <Button variant="accent" className="gap-2" onClick={() => runAction('start')} isLoading={actionBusy === 'start'}>
                    <Play className="h-4 w-4" /> Start crawl
                  </Button>
                )}
                {isActive && (
                  <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" /> Crawl in progress — {latestJob?.progress}% ({latestJob?.crawled_pages} pages)
                  </span>
                )}
              </EmptyState>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="activity">
          {!selectedJob ? (
            <Card>
              <EmptyState icon={FileCode2} title="No activity yet" description="Logs and errors from crawls of this project will appear here." />
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>Activity — job from {formatDate(selectedJob.created_at)}</CardTitle>
                  <CardDescription>
                    {selectedJob.logs?.length ?? 0} log lines · {selectedJob.errors?.length ?? 0} errors
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Input
                      value={logQuery}
                      onChange={(e) => setLogQuery(e.target.value)}
                      placeholder="Filter logs…"
                      className="h-8 w-44 pl-3"
                      aria-label="Filter log lines"
                    />
                  </div>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={copyLogs}>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {selectedJob.errors?.length > 0 && (
                  <div className="mb-4 space-y-2">
                    {filteredLogs.errors.map((error, idx) => (
                      <div key={`err-${idx}`} className="flex gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="break-words">{error}</span>
                      </div>
                    ))}
                  </div>
                )}
                {filteredLogs.logs.length === 0 && filteredLogs.errors.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    {logQuery ? 'No log lines match your filter.' : 'This job produced no log output.'}
                  </p>
                ) : (
                  <ol className="max-h-[480px] space-y-1 overflow-y-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                    {filteredLogs.logs.map((line, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="w-8 shrink-0 select-none text-right text-slate-500 tabular-nums">{idx + 1}</span>
                        <span className="break-all">{line}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="jobs">
          <Card>
            {jobs.length === 0 ? (
              <EmptyState icon={RotateCw} title="No crawl jobs yet" description="Start the first crawl from the button above — every run is recorded here." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <li key={job.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-medium text-slate-900">{formatDate(job.created_at)}</span>
                        <StatusBadge status={job.status} />
                      </div>
                      <p className="mt-1 text-xs tabular-nums text-slate-400">
                        {job.crawled_pages} / {job.total_pages || '—'} pages · {job.downloaded_assets} assets · {job.errors?.length ?? 0} errors
                      </p>
                      {(job.status === 'running' || job.status === 'queued') && (
                        <Progress value={job.progress} className="mt-2 max-w-xs" />
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedJobId(job.id)
                        setTab('activity')
                      }}
                    >
                      View logs
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this crawl?"
        description="The running crawl will be stopped. Pages already captured stay on disk, but no finished export is produced for this job."
        confirmLabel="Cancel crawl"
        loading={actionBusy === 'cancel'}
        onConfirm={() => runAction('cancel')}
      />
    </AppShell>
  )
}
