'use client'

import * as React from 'react'
import { ChevronDown, Download, FileArchive, FileCode2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/toast'
import { apiErrorMessage, projectsApi, type Project } from '@/lib/api'

export function DownloadMenu({ project, align = 'left' }: { project: Project; align?: 'left' | 'right' }) {
  const toast = useToast()
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState<string | null>(null)

  const download = async (format: 'zip' | 'html') => {
    setBusy(format)
    try {
      const filename = await projectsApi.download(project.id, format, project.name)
      toast.success('Download started.', filename)
    } catch (err) {
      toast.error('Download failed.', apiErrorMessage(err, 'The export is not available yet.'))
    } finally {
      setBusy(null)
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} disabled={Boolean(busy)}>
        <Download className="h-3.5 w-3.5" /> Download <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="menu"
            className={`absolute top-full z-20 mt-1.5 w-60 rounded-xl border border-white/10 bg-slate-900 p-1.5 shadow-popover animate-fade-in ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            <button type="button" role="menuitem" onClick={() => download('zip')} disabled={Boolean(busy)} className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/[0.03] disabled:opacity-50">
              <FileArchive className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>
                <span className="block text-sm font-medium text-white">Project ZIP</span>
                <span className="block text-xs text-slate-500">Pages, assets, README and package.json</span>
              </span>
            </button>
            <button type="button" role="menuitem" onClick={() => download('html')} disabled={Boolean(busy)} className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/[0.03] disabled:opacity-50">
              <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>
                <span className="block text-sm font-medium text-white">Single HTML file</span>
                <span className="block text-xs text-slate-500">Homepage only</span>
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}
