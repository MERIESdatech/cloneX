import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatBytes(bytes: number, decimals = 2) {
  if (!bytes) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date))
}

export function formatDateOnly(date: string | Date) {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
  }).format(new Date(date))
}

export function timeAgo(date: string | Date): string {
  const then = new Date(date).getTime()
  if (Number.isNaN(then)) return ''
  const seconds = Math.floor((Date.now() - then) / 1000)
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return formatDateOnly(date)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

/** Normalize user-entered site addresses: adds https:// when missing, validates scheme. */
export function normalizeUrlInput(raw: string): { url: string | null; error?: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { url: null, error: 'Enter a website URL.' }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { url: null, error: 'Only http:// and https:// URLs are supported.' }
    }
    if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return { url: null, error: 'That does not look like a valid domain.' }
    }
    return { url: parsed.toString() }
  } catch {
    return { url: null, error: 'Enter a valid URL, for example https://example.com.' }
  }
}

export function domainOf(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '')
  } catch {
    return rawUrl
  }
}

export function nameFromUrl(rawUrl: string): string {
  const host = domainOf(rawUrl)
  const label = host.split('.')[0] || host
  return label ? label[0].toUpperCase() + label.slice(1) : 'Untitled project'
}

export function initialsOf(nameOrEmail: string | null | undefined): string {
  if (!nameOrEmail) return '?'
  const cleaned = nameOrEmail.split('@')[0].replace(/[._-]+/g, ' ').trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return (parts[0]?.slice(0, 2) || '?').toUpperCase()
}

export const ACTIVE_JOB_STATUSES = ['running', 'queued']
