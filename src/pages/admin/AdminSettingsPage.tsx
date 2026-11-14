import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { NavLink, Navigate, useLocation } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import { cn } from '../../lib/cn'

type SocialLinks = {
  linkedin: string
  instagram: string
  x: string
}

function SocialsPanel() {
  const [links, setLinks] = useState<SocialLinks>({
    linkedin: '',
    instagram: '',
    x: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api<{ links: SocialLinks }>('/admin/settings/socials')
      setLinks(res.links)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load social links.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await api<{ links: SocialLinks }>('/admin/settings/socials', {
        method: 'PUT',
        body: JSON.stringify(links),
      })
      setLinks(res.links)
      toast.success('Social links saved. They appear in the site footer.')
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not save social links.'
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p className="mt-6 text-sm text-ink-muted">Loading socials…</p>
  }

  return (
    <form onSubmit={onSave} className="mt-6 max-w-lg space-y-4">
      <p className="text-sm text-ink-muted">
        These URLs power the Follow icons in the public and in-app footers. Use
        full profile or page links (https://…).
      </p>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Input
        label="LinkedIn"
        name="linkedin"
        type="url"
        required
        value={links.linkedin}
        onChange={(e) =>
          setLinks((prev) => ({ ...prev, linkedin: e.target.value }))
        }
        placeholder="https://www.linkedin.com/company/…"
      />
      <Input
        label="Instagram"
        name="instagram"
        type="url"
        required
        value={links.instagram}
        onChange={(e) =>
          setLinks((prev) => ({ ...prev, instagram: e.target.value }))
        }
        placeholder="https://www.instagram.com/…"
      />
      <Input
        label="X (Twitter)"
        name="x"
        type="url"
        required
        value={links.x}
        onChange={(e) => setLinks((prev) => ({ ...prev, x: e.target.value }))}
        placeholder="https://x.com/…"
      />
      <Button type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Save socials'}
      </Button>
    </form>
  )
}

export function AdminSettingsPage() {
  const location = useLocation()
  if (
    location.pathname === '/settings' ||
    !location.pathname.startsWith('/settings/socials')
  ) {
    return <Navigate to="/settings/socials" replace />
  }

  return (
    <AppShell>
      <PageHeader
        title="Settings"
        description="Platform configuration for the main 12 Star experience."
      />
      <nav
        aria-label="Settings sections"
        className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3"
      >
        <NavLink
          to="/settings/socials"
          className={({ isActive }) =>
            cn(
              'rounded-md px-3 py-1.5 text-sm font-semibold transition-colors',
              isActive
                ? 'bg-accent-subtle text-brand'
                : 'text-ink-muted hover:text-ink',
            )
          }
        >
          Socials
        </NavLink>
      </nav>
      <SocialsPanel />
    </AppShell>
  )
}
