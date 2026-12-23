'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, BellOff, CheckCheck, TriangleAlert } from 'lucide-react'
import { AppShell, markNotificationsRead, readNotificationIds } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { apiErrorMessage, crawlApi, projectsApi, type CrawlJob, type Project } from '@/lib/api'
import { cn, timeAgo } from '@/lib/utils'

interface JobEvent {
  job: CrawlJob
  projectName: string
  title: string
  description: string
  unread: boolean
}

export default function NotificationsPage() {
  const router = useRouter()
  const [jobs, setJobs] = React.useState<CrawlJob[]>([])
  const [projects, setProjects] = React.useState<Project[]>([])
  const [readIds, setReadIds] = React.useState<Set<string>>(new Set())
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all')

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [jobsRes, projectsRes] = await Promise.all([
        crawlApi.list(),
        projectsApi.list().catch(() => ({ data: [] as Project[] })),
      ])
      setJobs(jobsRes.data)
      setProjects(projectsRes.data)
      setReadIds(readNotificationIds())
      setLoadError('')
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Could not load notifications.'))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const events = React.useMemo<JobEvent[]>(() => {
    const nameById = new Map(projects.map((p) => [p.id, p.name]))
    return jobs
      .filter((j) => ['completed', 'failed', 'cancelled'].includes(j.status))
      .map((job) => ({
        job,
        projectName: nameById.get(job.project_id) || 'A project',
        title:
          job.status === 'completed'
            ? 'Crawl finished — template ready'
            : job.status === 'failed'
              ? 'Crawl failed'
              : 'Crawl cancelled',
        description:
          job.status === 'completed'
            ? `Captured ${job.crawled_pages} pages and ${job.downloaded_assets} assets. Ready to preview and download.`
            : job.status === 'failed'
              ? job.errors?.[0] || 'The crawl stopped with errors. Open the project logs for details.'
              : 'The crawl was stopped before finishing.',
        unread: !readIds.has(job.id),
      }))
      .sort((a, b) => +new Date(b.job.updated_at || b.job.created_at) - +new Date(a.job.updated_at || a.job.created_at))
  }, [jobs, projects, readIds])

  const visible = filter === 'unread' ? events.filter((e) => e.unread) : events
  const unreadCount = events.filter((e) => e.unread).length

  const openEvent = (event: JobEvent) => {
    markNotificationsRead([event.job.id])
    setReadIds(readNotificationIds())
    router.push(`/projects/${event.job.project_id}`)
  }

  const markAllRead = () => {
    markNotificationsRead(events.map((e) => e.job.id))
    setReadIds(readNotificationIds())
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Notifications</h1>
          <p className="mt-1 text-sm text-slate-400">
            {loading ? 'Loading…' : unreadCount > 0 ? `${unreadCount} unread` : 'You are all caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" className="gap-1.5 self-start sm:self-auto" onClick={markAllRead}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </Button>
        )}
      </div>

      <div className="mt-5">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as 'all' | 'unread')}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {loadError ? (
        <Card className="mt-6">
          <EmptyState icon={TriangleAlert} title="Could not load notifications" description={loadError}>
            <Button variant="outline" onClick={load}>Try again</Button>
          </EmptyState>
        </Card>
      ) : loading ? (
        <div className="mt-6 space-y-3" aria-label="Loading notifications">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : visible.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={filter === 'unread' ? BellOff : Bell}
            title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            description={
              filter === 'unread'
                ? 'Finished, failed and cancelled crawls will appear here until you read them.'
                : 'When a crawl finishes or fails, an entry will appear here with a link to the project.'
            }
          >
            <Link href="/projects">
              <Button variant="accent">Go to projects</Button>
            </Link>
          </EmptyState>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {visible.map((event) => (
            <button
              key={event.job.id}
              type="button"
              onClick={() => openEvent(event)}
              className={cn(
                'flex w-full items-start gap-3.5 rounded-xl border p-4 text-left shadow-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                event.unread ? 'border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/10' : 'border-white/10 bg-slate-900 hover:bg-white/[0.03]',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                  event.job.status === 'completed' && 'bg-emerald-500/10 text-emerald-400',
                  event.job.status === 'failed' && 'bg-red-500/10 text-red-400',
                  event.job.status === 'cancelled' && 'bg-white/[0.06] text-slate-400',
                )}
              >
                {event.job.status === 'failed' ? <TriangleAlert className="h-4.5 w-4.5" /> : <Bell className="h-4.5 w-4.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">{event.projectName}</span>
                  <StatusBadge status={event.job.status} />
                  {event.unread && <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Unread" />}
                </span>
                <span className="mt-0.5 block text-sm text-slate-300">{event.title}</span>
                <span className="mt-0.5 block break-words text-sm text-slate-400">{event.description}</span>
                <span className="mt-1 block text-xs text-slate-500">{timeAgo(event.job.updated_at || event.job.created_at)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </AppShell>
  )
}
