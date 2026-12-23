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
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between bg-slate-900 p-10 lg:flex">
        <Link href="/" className="inline-flex w-fit rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400">
          <Logo dark />
        </Link>
        <div className="max-w-md">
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
        <p className="text-xs leading-relaxed text-slate-500">
          cloneX is built for authorized redesign, migration and maintenance work.
        </p>
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-10">
        <div className="lg:hidden">
          <Link href="/" aria-label="cloneX home" className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            <div className="mt-7">{children}</div>
            <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>
          </div>
        </div>
        <p className="text-center text-xs text-slate-400 lg:text-left">
          Protected workspace — exports contain no credentials.
        </p>
      </main>
    </div>
  )
}
