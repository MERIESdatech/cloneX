import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning' | 'info'
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants = {
    default: 'bg-indigo-50 text-indigo-700 border-indigo-600/20',
    secondary: 'bg-slate-100 text-slate-600 border-slate-200',
    outline: 'border-slate-300 text-slate-600',
    destructive: 'bg-red-50 text-red-700 border-red-600/20',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-600/20',
    warning: 'bg-amber-50 text-amber-700 border-amber-600/25',
    info: 'bg-sky-50 text-sky-700 border-sky-600/20',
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
