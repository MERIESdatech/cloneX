import axios, { AxiosError } from 'axios'

// Empty by default: the browser talks to the Next.js origin and
// next.config rewrites proxy /api/* (and /health) to the backend.
// This avoids CORS and localhost/IPv6 port-forwarding issues.
// Set NEXT_PUBLIC_API_URL at build time only for split-origin deployments.
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || ''

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const onAuthPage = ['/login', '/register'].some((p) => window.location.pathname.startsWith(p))
      if (!onAuthPage) {
        localStorage.removeItem('token')
        const next = encodeURIComponent(window.location.pathname + window.location.search)
        window.location.href = `/login?next=${next}`
      }
    }
    return Promise.reject(error)
  },
)

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail
    if (typeof detail === 'string' && detail.trim()) return detail
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string }
      if (first?.msg) return first.msg
    }
    if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the backend running?'
    if (error.response?.status === 401) return 'Your session has expired. Please sign in again.'
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export interface User {
  id: string
  email: string
  full_name: string | null
  is_active: boolean
  is_superuser: boolean
  created_at: string
}

export interface Project {
  id: string
  owner_id: string
  name: string
  source_url: string
  status: string
  storage_path: string | null
  stats: Record<string, any>
  replacements: Record<string, any>
  export_format: string
  created_at: string
  updated_at: string
}

export interface CrawlJob {
  id: string
  project_id: string
  celery_task_id: string | null
  status: string
  progress: number
  total_pages: number
  crawled_pages: number
  downloaded_assets: number
  errors: string[]
  logs: string[]
  options: Record<string, any>
  created_at: string
  updated_at: string
}

export const authApi = {
  login: (email: string, password: string) => {
    const params = new URLSearchParams()
    params.append('username', email)
    params.append('password', password)
    return api.post('/auth/login', params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
  },
  register: (data: { email: string; password: string; full_name?: string }) =>
    api.post('/auth/register', data),
  me: () => api.get<User>('/users/me'),
  updateMe: (data: { full_name?: string; current_password?: string; new_password?: string }) =>
    api.put<User>('/users/me', data),
}

function filenameFromDisposition(header: string | undefined, fallback: string): string {
  if (!header) return fallback
  const match = header.match(/filename="?([^"]+)"?/)
  return match ? match[1] : fallback
}

export const projectsApi = {
  list: () => api.get<Project[]>('/projects/'),
  get: (id: string) => api.get<Project>(`/projects/${id}`),
  create: (data: { name: string; source_url: string; export_format?: string; replacements?: Record<string, any>; options?: Record<string, any> }) =>
    api.post<Project>('/projects/', data),
  update: (id: string, data: Partial<Project>) => api.put<Project>(`/projects/${id}`, data),
  delete: (id: string) => api.delete(`/projects/${id}`),
  /** Authenticated preview URL (iframes cannot send an Authorization header). */
  previewUrl: (id: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
    const base = `${API_BASE_URL}/api/v1/projects/${id}/preview`
    return token ? `${base}?access_token=${encodeURIComponent(token)}` : base
  },
  /** Download the exported project as a ZIP archive or single HTML file. */
  download: async (id: string, format: 'zip' | 'html' = 'zip', projectName?: string) => {
    const res = await api.get(`/projects/${id}/download`, {
      params: { format },
      responseType: 'blob',
    })
    const fallback = `${projectName || 'project'}.${format === 'zip' ? 'zip' : 'html'}`
    const filename = filenameFromDisposition(res.headers['content-disposition'] as string | undefined, fallback)
    const url = URL.createObjectURL(res.data as Blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    return filename
  },
}

export const crawlApi = {
  list: () => api.get<CrawlJob[]>('/crawl/'),
  get: (id: string) => api.get<CrawlJob>(`/crawl/${id}`),
  start: (project_id: string, options?: Record<string, any>) =>
    api.post<CrawlJob>('/crawl/', { project_id, options }),
  pause: (id: string) => api.patch<CrawlJob>(`/crawl/${id}/pause`),
  resume: (id: string) => api.patch<CrawlJob>(`/crawl/${id}/resume`),
  cancel: (id: string) => api.patch<CrawlJob>(`/crawl/${id}/cancel`),
}

export const healthApi = {
  check: async (): Promise<boolean> => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 4000)
    try {
      const res = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal })
      return res.ok
    } catch {
      return false
    } finally {
      window.clearTimeout(timeout)
    }
  },
}
