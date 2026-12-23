'use client'

import * as React from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Check,
  ShieldCheck,
  Globe,
  Image as ImageIcon,
  Link2,
  Eraser,
  LayoutTemplate,
  Package,
  FolderOpen,
  Download,
  Lock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/logo'
import { cn } from '@/lib/utils'

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.45, ease: 'easeOut' as const },
}

const steps = [
  {
    title: 'Connect a site you manage',
    text: 'Paste the URL of a website you own, administer, or have written permission to clone. Private and local network targets are blocked by default.',
  },
  {
    title: 'Crawl pages and assets',
    text: 'cloneX follows internal links and sitemaps, respects robots.txt, and downloads HTML, CSS, JavaScript, images, fonts and media.',
  },
  {
    title: 'Clean and rewrite',
    text: 'Absolute URLs become local paths, broken references are repaired, and analytics, tracking scripts and proprietary branding tokens are removed.',
  },
  {
    title: 'Preview, compare, export',
    text: 'Open the generated template next to the original, then download a ready-to-edit ZIP with pages, assets, a README and a package.json starter.',
  },
]

const features = [
  {
    icon: Globe,
    title: 'Full-site crawl',
    text: 'Internal link following and sitemap discovery with configurable depth and page limits, so small and mid-sized sites are captured methodically.',
  },
  {
    icon: ImageIcon,
    title: 'Complete asset capture',
    text: 'Stylesheets, scripts, images, fonts and icons are downloaded into an organized assets/ tree instead of being hotlinked from the source.',
  },
  {
    icon: Link2,
    title: 'Local link rewriting',
    text: 'Every page and asset reference is rewritten to local paths, so the exported template keeps working offline and on any host.',
  },
  {
    icon: Eraser,
    title: 'Privacy and brand cleanup',
    text: 'Tracking snippets and credentials are stripped, and branding details become editable placeholders such as {{COMPANY_NAME}} and {{EMAIL}}.',
  },
  {
    icon: LayoutTemplate,
    title: 'Side-by-side preview',
    text: 'Compare the original site with your generated template in split view before you commit to a redesign direction.',
  },
  {
    icon: Package,
    title: 'Editable ZIP export',
    text: 'Download the whole project as a ZIP — or a single HTML file — with a generated README that explains the structure.',
  },
]

const useCases = [
  {
    title: 'Freelancers and agencies',
    text: 'Rebuild a client site you already manage into a clean template you can redesign, hand off, or migrate to a new stack without screenshotting your way through it.',
  },
  {
    title: 'Site owners',
    text: 'Recover an editable copy of the site you own before a redesign, a migration, or a hosting change — pages, assets and structure intact.',
  },
  {
    title: 'Students and open-source maintainers',
    text: 'Learn from the structure of projects you maintain, preserve legacy sites your community depends on, and document them properly.',
  },
]

const faqs = [
  {
    q: 'What kinds of websites can I clone?',
    a: 'Only websites you own, administer, or have explicit permission to clone — for example a client site you maintain or your own company website before a redesign. cloneX blocks private-network and localhost targets by default.',
  },
  {
    q: 'Does cloneX respect robots.txt?',
    a: 'Yes. Crawls respect robots.txt by default, and you can keep that protection on for every project in the creation dialog and in your workspace preferences.',
  },
  {
    q: 'What is removed from the export?',
    a: 'Analytics and tracking scripts, authentication tokens and credential-bearing references are stripped. Branding details such as company name, email, phone and address are replaced with editable placeholders you can fill in or search-and-replace later.',
  },
  {
    q: 'What do I get at the end?',
    a: 'A ZIP containing the crawled pages, a local assets/ folder (CSS, JS, images, fonts), a README.md describing the project, and a package.json starter. You can also download a single self-contained HTML file for quick reference.',
  },
  {
    q: 'Can I preview the clone before downloading?',
    a: 'Yes. Every finished project can be previewed in the workspace — original, generated, or both side by side — on desktop or mobile widths.',
  },
]

function WorkspaceMock() {
  const rows = [
    { name: 'client-redesign', url: 'client-site.com', status: 'Ready', tone: 'bg-emerald-500/10 text-emerald-300 border-emerald-600/20', dot: 'bg-emerald-500/100' },
    { name: 'old-portfolio', url: 'portfolio.example', status: 'Running · 68%', tone: 'bg-sky-500/10 text-sky-300 border-sky-600/20', dot: 'bg-sky-500/100' },
    { name: 'shop-migration', url: 'magasin.example', status: 'Queued', tone: 'bg-amber-500/10 text-amber-300 border-amber-600/25', dot: 'bg-amber-500/100' },
  ]
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-popover" aria-hidden="true">
      <div className="flex items-center gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
        <span className="ml-3 hidden rounded-md bg-slate-900 px-2.5 py-1 text-xs text-slate-500 sm:block">
          cloneX workspace · Projects
        </span>
      </div>
      <div className="grid sm:grid-cols-[180px_1fr]">
        <div className="hidden border-r border-white/10 bg-white/[0.03]/70 p-4 sm:block">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-[10px] font-bold text-white">X</span>
            <span className="text-sm font-semibold text-white">cloneX</span>
          </div>
          <div className="mt-5 space-y-1 text-sm">
            <p className="rounded-md bg-white/[0.06] px-2.5 py-1.5 font-medium text-white">Dashboard</p>
            <p className="px-2.5 py-1.5 text-slate-400">Projects</p>
            <p className="px-2.5 py-1.5 text-slate-400">History</p>
            <p className="px-2.5 py-1.5 text-slate-400">Logs</p>
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white">Projects</p>
            <span className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white">New project</span>
          </div>
          <div className="mt-4 space-y-2.5">
            {rows.map((row) => (
              <div key={row.name} className="flex items-center gap-3 rounded-lg border border-white/10 px-3.5 py-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-500/10 text-blue-400">
                  <FolderOpen className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{row.name}</span>
                  <span className="block truncate text-xs text-slate-500">{row.url}</span>
                </span>
                <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', row.tone)}>
                  <span className={cn('h-1.5 w-1.5 rounded-full', row.dot)} />
                  {row.status}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-white/10 px-3.5 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Crawl · old-portfolio</span>
              <span className="tabular-nums text-slate-500">34 / 50 pages</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full w-[68%] rounded-full bg-blue-600" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const [signedIn, setSignedIn] = React.useState(false)
  React.useEffect(() => {
    setSignedIn(Boolean(localStorage.getItem('token')))
  }, [])

  const primaryHref = signedIn ? '/dashboard' : '/register'
  const primaryLabel = signedIn ? 'Open your workspace' : 'Create a workspace'

  return (
    <div className="min-h-screen bg-[#05070c] text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05070c]/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="cloneX home" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-400 md:flex" aria-label="Sections">
            <a href="#how-it-works" className="transition-colors hover:text-white">How it works</a>
            <a href="#features" className="transition-colors hover:text-white">Features</a>
            <a href="#use-cases" className="transition-colors hover:text-white">Use cases</a>
            <a href="#faq" className="transition-colors hover:text-white">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            {!signedIn && (
              <Link href="/login">
                <Button variant="ghost" size="sm">Sign in</Button>
              </Link>
            )}
            <Link href={primaryHref}>
              <Button size="sm" variant="default">{signedIn ? 'Dashboard' : 'Get started'}</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="dot-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -top-48 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-blue-600/25 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,transparent_45%,#05070c_100%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24 lg:px-8">
            <motion.div {...fadeUp} className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Built for sites you own or administer
              </span>
              <h1 className="mt-6 text-balance text-5xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
                Turn a website you manage into an editable template
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-400">
                cloneX crawls an authorized website, downloads its pages and assets, strips tracking
                and proprietary branding, and exports a clean project you can redesign, migrate or hand off.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href={primaryHref}>
                  <Button size="lg" variant="accent" className="gap-2">
                    {primaryLabel} <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button size="lg" variant="outline">See how it works</Button>
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-400">
                {['Respects robots.txt', 'Tracking stripped from exports', 'ZIP template download'].map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-emerald-400" /> {item}
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div {...fadeUp} className="mx-auto mt-14 max-w-4xl">
              <WorkspaceMock />
              <p className="mt-3 text-center text-xs text-slate-500">
                Workspace preview — projects, live crawl progress and exports in one place.
              </p>
            </motion.div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <motion.div {...fadeUp} className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
              <p className="mt-3 text-slate-400">
                Four steps from a live site to a template your team can actually edit.
              </p>
            </motion.div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, idx) => (
                <motion.div key={step.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: idx * 0.06 }} className="rounded-xl border border-white/10 bg-slate-900 p-5 shadow-card">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                    {idx + 1}
                  </span>
                  <h3 className="mt-4 font-semibold text-white">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 border-y border-white/10 bg-white/[0.03]">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <motion.div {...fadeUp} className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight">Everything a careful extraction needs</h2>
              <p className="mt-3 text-slate-400">
                No screenshots-and-guesswork. cloneX produces real files, with real local references.
              </p>
            </motion.div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, idx) => (
                <motion.div key={feature.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: idx * 0.04 }} className="rounded-xl border border-white/10 bg-slate-900 p-6 shadow-card">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                    <feature.icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-semibold text-white">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="use-cases" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <motion.div {...fadeUp} className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight">Who it is for</h2>
              <p className="mt-3 text-slate-400">
                cloneX is a working tool for people who maintain websites — not a shortcut around other people&apos;s work.
              </p>
            </motion.div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {useCases.map((item) => (
                <motion.div key={item.title} {...fadeUp} className="rounded-xl border border-white/10 bg-slate-900 p-6 shadow-card">
                  <h3 className="font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-white/10 bg-[#04060d]">
          <div
            className="pointer-events-none absolute -left-32 top-0 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_auto] lg:items-center lg:px-8">
            <motion.div {...fadeUp}>
              <p className="inline-flex items-center gap-2 text-sm font-medium text-blue-300">
                <Lock className="h-4 w-4" /> Responsible use, by design
              </p>
              <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight text-white">
                Only clone what you are allowed to clone
              </h2>
              <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-slate-300">
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> You confirm ownership or permission when creating every project.</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> robots.txt is respected by default; private-network targets are blocked.</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> Exports never include credentials and strip tracking code.</li>
              </ul>
            </motion.div>
            <Link href={primaryHref}>
              <Button size="lg" variant="accent" className="gap-2">
                {primaryLabel} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <motion.div {...fadeUp}>
              <h2 className="text-3xl font-semibold tracking-tight">Frequently asked questions</h2>
            </motion.div>
            <div className="mt-8 space-y-3">
              {faqs.map((faq, idx) => (
                <details
                  key={faq.q}
                  open={idx === 0}
                  className="group rounded-xl border border-white/10 bg-slate-900 shadow-card open:shadow-none"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium text-white marker:hidden [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <span className="text-slate-500 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400">{faq.a}</p>
                </details>
              ))}
            </div>
            <div className="mt-10 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-5 py-4 text-sm text-slate-400">
              <Download className="h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
              <p>
                Exports include a generated README explaining the project structure — open it first when you unzip a template.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between lg:px-8">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
              Website template extraction for authorized redesign and migration projects.
            </p>
          </div>
          <nav className="flex gap-14 text-sm" aria-label="Footer">
            <div>
              <p className="font-semibold text-white">Product</p>
              <ul className="mt-3 space-y-2 text-slate-400">
                <li><Link href={primaryHref} className="hover:text-white">Workspace</Link></li>
                <li><Link href="/projects" className="hover:text-white">Projects</Link></li>
                <li><Link href="/login" className="hover:text-white">Sign in</Link></li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-white">Resources</p>
              <ul className="mt-3 space-y-2 text-slate-400">
                <li><a href="#how-it-works" className="hover:text-white">How it works</a></li>
                <li><a href="#features" className="hover:text-white">Features</a></li>
                <li><a href="#faq" className="hover:text-white">FAQ</a></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} cloneX</p>
            <p>Clone only websites you own or have explicit permission to clone.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
