'use client'

import * as React from 'react'
import { Dialog, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/toast'
import { apiErrorMessage, crawlApi, projectsApi, type Project } from '@/lib/api'
import { cn, nameFromUrl, normalizeUrlInput } from '@/lib/utils'

export interface CrawlPreset {
  id: string
  label: string
  description: string
  max_depth: number
  max_pages: number
}

export const CRAWL_PRESETS: CrawlPreset[] = [
  { id: 'quick', label: 'Quick', description: 'Homepage + main pages', max_depth: 2, max_pages: 20 },
  { id: 'standard', label: 'Standard', description: 'Most of the site', max_depth: 3, max_pages: 50 },
  { id: 'deep', label: 'Deep', description: 'Large sites, slower', max_depth: 5, max_pages: 150 },
]

export interface CrawlPreferences {
  presetId: string
  respectRobots: boolean
}

export function loadPreferences(): CrawlPreferences {
  try {
    const raw = localStorage.getItem('clonex.preferences')
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CrawlPreferences>
      return {
        presetId: CRAWL_PRESETS.some((p) => p.id === parsed.presetId) ? (parsed.presetId as string) : 'standard',
        respectRobots: parsed.respectRobots !== false,
      }
    }
  } catch {
    // fall through to defaults
  }
  return { presetId: 'standard', respectRobots: true }
}

interface NewProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialUrl?: string
  onCreated?: (project: Project) => void
}

export function NewProjectDialog({ open, onOpenChange, initialUrl = '', onCreated }: NewProjectDialogProps) {
  const toast = useToast()
  const [name, setName] = React.useState('')
  const [sourceUrl, setSourceUrl] = React.useState('')
  const [exportFormat, setExportFormat] = React.useState('html')
  const [presetId, setPresetId] = React.useState('standard')
  const [respectRobots, setRespectRobots] = React.useState(true)
  const [authorized, setAuthorized] = React.useState(false)
  const [urlError, setUrlError] = React.useState('')
  const [creating, setCreating] = React.useState(false)
  const [branding, setBranding] = React.useState({ company_name: '', email: '', phone: '', address: '' })
  const nameEditedRef = React.useRef(false)

  React.useEffect(() => {
    if (!open) return
    const prefs = loadPreferences()
    setPresetId(prefs.presetId)
    setRespectRobots(prefs.respectRobots)
    setSourceUrl(initialUrl)
    setUrlError('')
    setAuthorized(false)
    nameEditedRef.current = false
    setName(initialUrl ? nameFromUrl(initialUrl) : '')
  }, [open, initialUrl])

  const handleUrlChange = (value: string) => {
    setSourceUrl(value)
    setUrlError('')
    if (!nameEditedRef.current && value.trim()) {
      setName(nameFromUrl(value))
    }
  }

  const preset = CRAWL_PRESETS.find((p) => p.id === presetId) ?? CRAWL_PRESETS[1]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = normalizeUrlInput(sourceUrl)
    if (!normalized.url) {
      setUrlError(normalized.error || 'Enter a valid URL.')
      return
    }
    if (!name.trim()) {
      setUrlError('')
      toast.error('Project name is required.')
      return
    }
    if (!authorized) {
      toast.error('Please confirm you own this site or have permission to clone it.')
      return
    }

    setCreating(true)
    try {
      const replacements: Record<string, string> = {
        company_name: branding.company_name.trim() || '{{COMPANY_NAME}}',
        email: branding.email.trim() || '{{EMAIL}}',
        phone: branding.phone.trim() || '{{PHONE}}',
        address: branding.address.trim() || '{{ADDRESS}}',
        copyright: '{{COPYRIGHT}}',
        project_name: name.trim(),
      }
      const res = await projectsApi.create({
        name: name.trim(),
        source_url: normalized.url,
        export_format: exportFormat,
        replacements,
      })
      const project = res.data
      try {
        await crawlApi.start(project.id, {
          max_depth: preset.max_depth,
          max_pages: preset.max_pages,
          respect_robots: respectRobots,
        })
        toast.success('Project created — crawl started.', `${project.name} · depth ${preset.max_depth}, up to ${preset.max_pages} pages.`)
      } catch (err) {
        toast.error('Project created, but the crawl could not start.', apiErrorMessage(err))
      }
      onOpenChange(false)
      onCreated?.(project)
    } catch (err) {
      toast.error('Could not create the project.', apiErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="pr-8">
          <DialogTitle>New clone project</DialogTitle>
          <DialogDescription>
            Enter a website you own or are authorized to clone. cloneX respects robots.txt by default.
          </DialogDescription>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <Label htmlFor="np-name">Project name</Label>
            <Input
              id="np-name"
              value={name}
              onChange={(e) => {
                nameEditedRef.current = true
                setName(e.target.value)
              }}
              placeholder="My redesigned site"
              className="mt-1.5"
              autoComplete="off"
            />
          </div>
          <div>
            <Label htmlFor="np-url">Website URL</Label>
            <Input
              id="np-url"
              type="url"
              inputMode="url"
              value={sourceUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://example.com"
              className="mt-1.5"
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? 'np-url-error' : undefined}
              autoComplete="off"
            />
            {urlError && (
              <p id="np-url-error" className="mt-1.5 text-xs text-red-600" role="alert">
                {urlError}
              </p>
            )}
          </div>

          <div>
            <Label>Crawl depth</Label>
            <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Crawl preset">
              {CRAWL_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={presetId === p.id}
                  onClick={() => setPresetId(p.id)}
                  className={cn(
                    'rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    presetId === p.id
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-slate-300 bg-white hover:border-slate-400',
                  )}
                >
                  <span className={cn('block text-sm font-medium', presetId === p.id ? 'text-indigo-900' : 'text-slate-900')}>
                    {p.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">{p.description}</span>
                  <span className="mt-1 block text-[11px] text-slate-400">
                    depth {p.max_depth} · ≤{p.max_pages} pages
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div>
              <Label htmlFor="np-robots">Respect robots.txt</Label>
              <p className="mt-1 text-xs text-slate-500">
                Recommended. Skips URLs disallowed by the site owner.
              </p>
            </div>
            <Switch id="np-robots" checked={respectRobots} onCheckedChange={setRespectRobots} aria-label="Respect robots.txt" />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <Label htmlFor="np-format">Export format</Label>
              <div className="mt-1.5">
                <Select id="np-format" value={exportFormat} onChange={(e) => setExportFormat(e.target.value)}>
                  <option value="html">HTML template (pages + assets)</option>
                </Select>
              </div>
            </div>
          </div>

          <details className="group rounded-lg border border-slate-200">
            <summary className="cursor-pointer list-none px-3.5 py-3 text-sm font-medium text-slate-700 marker:hidden [&::-webkit-details-marker]:hidden">
              Branding placeholders <span className="font-normal text-slate-400">(optional)</span>
            </summary>
            <div className="space-y-3 border-t border-slate-100 px-3.5 py-3">
              <p className="text-xs leading-relaxed text-slate-500">
                Values you enter replace the generic placeholders in the export. Leave blank to keep
                {' '}<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">{'{{COMPANY_NAME}}'}</code> markers you can fill in later.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="np-company">Company name</Label>
                  <Input id="np-company" value={branding.company_name} onChange={(e) => setBranding({ ...branding, company_name: e.target.value })} className="mt-1.5" placeholder="Acme Studio" autoComplete="organization" />
                </div>
                <div>
                  <Label htmlFor="np-email">Email</Label>
                  <Input id="np-email" type="email" value={branding.email} onChange={(e) => setBranding({ ...branding, email: e.target.value })} className="mt-1.5" placeholder="hello@example.com" autoComplete="email" />
                </div>
                <div>
                  <Label htmlFor="np-phone">Phone</Label>
                  <Input id="np-phone" value={branding.phone} onChange={(e) => setBranding({ ...branding, phone: e.target.value })} className="mt-1.5" placeholder="+212 6 00 00 00 00" autoComplete="tel" />
                </div>
                <div>
                  <Label htmlFor="np-address">Address</Label>
                  <Input id="np-address" value={branding.address} onChange={(e) => setBranding({ ...branding, address: e.target.value })} className="mt-1.5" placeholder="Casablanca, Morocco" autoComplete="street-address" />
                </div>
              </div>
            </div>
          </details>

          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => setAuthorized(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600"
              required
            />
            <span>
              I own this website or have explicit permission to clone it, and I will respect its
              terms of service and robots.txt directives.
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={creating}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" isLoading={creating} disabled={!authorized}>
            Create &amp; start crawl
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
