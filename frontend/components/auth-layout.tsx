import * as React from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { Logo } from '@/components/logo'

const points = [
  'Crawl only websites you own or administer',
  'robots.txt respected by default',
  'Tracking and tokens stripped from every export',
]

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <div className="grid min-h-screen bg-[#05070c] lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#04060d] p-10 lg:flex">
        <div className="dot-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[560px] -translate-x-1/2 rounded-full bg-blue-600/25 blur-3xl"
          aria-hidden="true"
        />
        <Link href="/" className="relative z-10 inline-flex w-fit rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
          <Logo dark />
        </Link>
        <div className="relative z-10 max-w-md">
          <h2 className="text-3xl font-semibold leading-snug tracking-tight text-white">
            Extract templates from sites you have the right to work on.
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-slate-300">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 text-xs leading-relaxed text-slate-500">
          cloneX is built for authorized redesign, migration and maintenance work.
        </p>
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-10">
        <div className="lg:hidden">
          <Link href="/" aria-label="cloneX home" className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
            <div className="mt-7">{children}</div>
            <div className="mt-6 text-center text-sm text-slate-400">{footer}</div>
          </div>
        </div>
        <p className="text-center text-xs text-slate-500 lg:text-left">
          Protected workspace — exports contain no credentials.
        </p>
      </main>
    </div>
  )
}
