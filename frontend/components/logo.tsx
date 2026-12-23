import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8 shrink-0', className)} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0f172a" />
      <rect x="15" y="15" width="26" height="26" rx="6" fill="none" stroke="#ffffff" strokeWidth="5" />
      <rect x="25" y="25" width="26" height="26" rx="6" fill="#4f46e5" />
      <path d="M33 33l10 10M43 33L33 43" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ dark = false, markClassName }: { dark?: boolean; markClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={markClassName} />
      <span
        className={cn(
          'text-lg font-semibold tracking-tight',
          dark ? 'text-white' : 'text-slate-900',
        )}
      >
        clone<span className="text-indigo-600">X</span>
      </span>
    </span>
  )
}
