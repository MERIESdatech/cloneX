import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning' | 'info'
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants = {
    default: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
    secondary: 'bg-white/[0.06] text-slate-400 border-white/10',
    outline: 'border-white/15 text-slate-400',
    destructive: 'bg-red-500/10 text-red-300 border-red-600/20',
    success: 'bg-emerald-500/10 text-emerald-300 border-emerald-600/20',
    warning: 'bg-amber-500/10 text-amber-300 border-amber-600/25',
    info: 'bg-sky-500/10 text-sky-300 border-sky-600/20',
  }
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}

export { Badge }
