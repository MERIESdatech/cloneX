import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8 shrink-0', className)} aria-hidden="true">
      <defs>
        <linearGradient id="clonex-logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2563eb" />
          <stop offset="1" stopColor="#0c40cf" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#clonex-logo-grad)" />
      <rect x="15" y="15" width="26" height="26" rx="6" fill="none" stroke="#ffffff" strokeWidth="5" />
      <rect x="25" y="25" width="26" height="26" rx="6" fill="#0b1020" fillOpacity="0.35" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="2" />
      <path d="M33 33l10 10M43 33L33 43" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ dark = false, markClassName }: { dark?: boolean; markClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={markClassName} />
      <span className="text-lg font-semibold tracking-tight text-white">
        clone<span className="text-blue-400">X</span>
      </span>
    </span>
  )
}
