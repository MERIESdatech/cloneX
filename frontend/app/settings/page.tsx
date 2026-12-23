'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, KeyRound, LogOut, SlidersHorizontal, UserRound } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { CRAWL_PRESETS, loadPreferences } from '@/components/new-project-dialog'
import { useToast } from '@/components/toast'
import { apiErrorMessage, authApi, type User } from '@/lib/api'
import { formatDateOnly, initialsOf } from '@/lib/utils'

export default function SettingsPage() {
  const router = useRouter()
  const toast = useToast()
  const [user, setUser] = React.useState<User | null>(null)
  const [loading, setLoading] = React.useState(true)

  const [fullName, setFullName] = React.useState('')
  const [savingProfile, setSavingProfile] = React.useState(false)

  const [currentPassword, setCurrentPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [showPasswords, setShowPasswords] = React.useState(false)
  const [savingPassword, setSavingPassword] = React.useState(false)
  const [passwordError, setPasswordError] = React.useState('')

  const [presetId, setPresetId] = React.useState('standard')
  const [respectRobots, setRespectRobots] = React.useState(true)
  const [prefsDirty, setPrefsDirty] = React.useState(false)

  React.useEffect(() => {
    authApi
      .me()
      .then((res) => {
        setUser(res.data)
        setFullName(res.data.full_name || '')
      })
      .catch(() => {})
      .finally(() => setLoading(false))
    const prefs = loadPreferences()
    setPresetId(prefs.presetId)
    setRespectRobots(prefs.respectRobots)
  }, [])

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = fullName.trim()
    if (!name) {
      toast.error('Full name cannot be empty.')
      return
    }
    setSavingProfile(true)
    try {
      const res = await authApi.updateMe({ full_name: name })
      setUser(res.data)
      toast.success('Profile updated.')
    } catch (err) {
      toast.error('Could not update your profile.', apiErrorMessage(err))
    } finally {
      setSavingProfile(false)
    }
  }

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.')
      return
    }
    setSavingPassword(true)
    try {
      await authApi.updateMe({ current_password: currentPassword, new_password: newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      toast.success('Password updated.', 'Use the new password at your next sign-in. Existing sessions stay valid until they expire.')
    } catch (err) {
      setPasswordError(apiErrorMessage(err, 'Could not update your password.'))
    } finally {
      setSavingPassword(false)
    }
  }

  const savePreferences = () => {
    try {
      localStorage.setItem('clonex.preferences', JSON.stringify({ presetId, respectRobots }))
      setPrefsDirty(false)
      toast.success('Preferences saved.', 'New projects will use these crawl defaults.')
    } catch {
      toast.error('Could not save preferences in this browser.')
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    router.push('/login')
  }

  if (loading) {
    return (
      <AppShell>
        <div className="max-w-3xl space-y-6" aria-label="Loading settings">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div className="max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">Account, security and crawl defaults for this workspace.</p>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-5 w-5 text-slate-500" aria-hidden="true" /> Profile
            </CardTitle>
            <CardDescription>How you appear in this workspace. Changes save to your account.</CardDescription>
          </CardHeader>
          <CardContent>
            {user && (
              <div className="mb-5 flex items-center gap-3.5 rounded-lg bg-white/[0.03] px-4 py-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                  {initialsOf(user.full_name || user.email)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{user.full_name || 'No name set'}</p>
                  <p className="truncate text-xs text-slate-500">
                    {user.email} · member since {formatDateOnly(user.created_at)}
                  </p>
                </div>
                {user.is_superuser && <Badge variant="info">Admin</Badge>}
                <Badge variant={user.is_active ? 'success' : 'destructive'}>{user.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
            )}
            <form onSubmit={saveProfile} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={user?.email || ''} disabled className="mt-1.5" aria-describedby="email-hint" />
                <p id="email-hint" className="mt-1.5 text-xs text-slate-500">Email is your sign-in identifier and cannot be changed here.</p>
              </div>
              <div>
                <Label htmlFor="full-name">Full name</Label>
                <Input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1.5" autoComplete="name" placeholder="Your name" />
              </div>
              <Button type="submit" variant="accent" isLoading={savingProfile}>Save profile</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-slate-500" aria-hidden="true" /> Password
            </CardTitle>
            <CardDescription>Verified against your current password before it changes.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePassword} className="space-y-4">
              <div>
                <Label htmlFor="current-password">Current password</Label>
                <Input id="current-password" type={showPasswords ? 'text' : 'password'} autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required className="mt-1.5" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" type={showPasswords ? 'text' : 'password'} autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} className="mt-1.5" aria-describedby="new-password-hint" />
                  <p id="new-password-hint" className="mt-1.5 text-xs text-slate-500">At least 8 characters.</p>
                </div>
                <div>
                  <Label htmlFor="confirm-password">Confirm new password</Label>
                  <Input id="confirm-password" type={showPasswords ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required className="mt-1.5" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="accent" isLoading={savingPassword}>Update password</Button>
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  aria-pressed={showPasswords}
                >
                  {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showPasswords ? 'Hide' : 'Show'} passwords
                </button>
              </div>
              {passwordError && (
                <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">{passwordError}</p>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-slate-500" aria-hidden="true" /> Crawl defaults
            </CardTitle>
            <CardDescription>Applied to new projects in this browser. You can still adjust them per project.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="default-preset">Default crawl preset</Label>
              <div className="mt-1.5 max-w-xs">
                <Select
                  id="default-preset"
                  value={presetId}
                  onChange={(e) => { setPresetId(e.target.value); setPrefsDirty(true) }}
                >
                  {CRAWL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label} — {p.description}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-3">
              <div>
                <Label htmlFor="default-robots">Respect robots.txt by default</Label>
                <p className="mt-1 text-xs text-slate-400">Recommended for every crawl.</p>
              </div>
              <Switch id="default-robots" checked={respectRobots} onCheckedChange={(v) => { setRespectRobots(v); setPrefsDirty(true) }} aria-label="Respect robots.txt by default" />
            </div>
            <Button variant="accent" onClick={savePreferences} disabled={!prefsDirty}>Save preferences</Button>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Session</CardTitle>
            <CardDescription>Sign out of cloneX in this browser.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="gap-2 text-red-300 hover:border-red-300 hover:bg-red-500/10 hover:text-red-300" onClick={logout}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
