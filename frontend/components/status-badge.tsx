import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type Tone = 'success' | 'warning' | 'destructive' | 'info' | 'secondary'

const META: Record<string, { label: string; tone: Tone; pulse?: boolean }> = {
  ready: { label: 'Ready', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  running: { label: 'Running', tone: 'info', pulse: true },
  queued: { label: 'Queued', tone: 'warning', pulse: true },
  pending: { label: 'Pending', tone: 'warning' },
  paused: { label: 'Paused', tone: 'secondary' },
  failed: { label: 'Failed', tone: 'destructive' },
  cancelled: { label: 'Cancelled', tone: 'destructive' },
  canceled: { label: 'Cancelled', tone: 'destructive' },
}

const DOT: Record<Tone, string> = {
  success: 'bg-emerald-500/100',
  warning: 'bg-amber-500/100',
  destructive: 'bg-red-500/100',
  info: 'bg-sky-500/100',
  secondary: 'bg-slate-400',
}

export function StatusBadge({ status, className }: { status: string | null | undefined; className?: string }) {
  const key = (status || 'pending').toLowerCase()
  const meta = META[key] ?? { label: status || 'Pending', tone: 'secondary' as Tone }
  return (
    <Badge variant={meta.tone} className={className}>
      <span className={cn('h-1.5 w-1.5 rounded-full', DOT[meta.tone], meta.pulse && 'animate-pulse')} />
      {meta.label}
    </Badge>
  )
}
