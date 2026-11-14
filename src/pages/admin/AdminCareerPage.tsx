import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'

type CareerRow = {
  userId: string
  username: string
  email: string | null
  displayName: string
  publicSlug: string
  isPublic: boolean
  publicParentApproved: boolean
  publicSuspended: boolean
  headline: string | null
  userStatus: string
  emailRedacted?: boolean
}

export function AdminCareerPage() {
  const { can } = useAuth()
  const [q, setQ] = useState('')
  const [profiles, setProfiles] = useState<CareerRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspendCareer = can('career.suspend')
  const canUnpublish = can('career.unpublish')

  const load = useCallback(async () => {
    try {
      const data = await api<{ profiles: CareerRow[] }>(
        `/admin/career${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`,
      )
      setProfiles(data.profiles)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load career profiles.',
      )
    }
  }, [q])

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 200)
    return () => window.clearTimeout(t)
  }, [load])

  function suspend(row: CareerRow, nextSuspend: boolean) {
    ask({
      title: nextSuspend
        ? `Suspend ${row.displayName}?`
        : `Restore ${row.displayName}?`,
      description: nextSuspend
        ? 'Their public career page will be hidden until restored.'
        : 'Their public career page can become visible again if still opted in.',
      confirmLabel: nextSuspend ? 'Suspend' : 'Restore',
      tone: nextSuspend ? 'danger' : 'primary',
      reason: {
        label: 'Reason',
        placeholder: nextSuspend
          ? 'Why is this public profile being suspended?'
          : 'Why is this public profile being restored?',
        helperText: 'Required for the audit log.',
        required: true,
      },
      onConfirm: async (reason) => {
        setBusyId(row.userId)
        try {
          await api(`/admin/career/${row.userId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              publicSuspended: nextSuspend,
              reason: reason!,
            }),
          })
          toast.success({
            title: nextSuspend ? 'Profile suspended' : 'Profile restored',
            message: `${row.displayName}’s public career visibility was updated.`,
          })
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Could not update profile.'
          setError(message)
          toast.error(message)
        } finally {
          setBusyId(null)
        }
      },
    })
  }

  function removePublic(row: CareerRow) {
    ask({
      title: `Remove ${row.displayName} from public?`,
      description:
        'This turns off public visibility and suspends the profile.',
      confirmLabel: 'Remove public',
      tone: 'danger',
      reason: {
        label: 'Reason',
        placeholder: 'Why is this profile being removed from public view?',
        helperText: 'Required for the audit log.',
        required: true,
      },
      onConfirm: async (reason) => {
        setBusyId(row.userId)
        try {
          await api(`/admin/career/${row.userId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              isPublic: false,
              publicSuspended: true,
              reason: reason!,
            }),
          })
          toast.success({
            title: 'Removed from public',
            message: `${row.displayName}’s career page is no longer public.`,
          })
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Could not remove profile.'
          setError(message)
          toast.error(message)
        } finally {
          setBusyId(null)
        }
      },
    })
  }

  return (
    <AppShell>
      <PageHeader
        title="Career profiles"
        description="Suspend or remove public career-page entries. Actions are audit-logged."
      />

      <div className="mt-6 max-w-md">
        <Input
          label="Search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Username, name, or slug"
        />
      </div>

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-8 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Visibility</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {profiles.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-ink-muted"
                >
                  No student profiles match.
                </td>
              </tr>
            ) : (
              profiles.map((p) => (
                <tr key={p.userId} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{p.displayName}</p>
                    <p className="text-ink-muted">
                      @{p.username}
                      {p.email ? ` · ${p.email}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">/{p.publicSlug}</td>
                  <td className="px-4 py-3">
                    <Chip
                      tone={
                        p.publicSuspended
                          ? 'danger'
                          : p.isPublic
                            ? 'success'
                            : 'neutral'
                      }
                    >
                      {p.publicSuspended
                        ? 'Suspended'
                        : p.isPublic
                          ? p.publicParentApproved
                            ? 'Public opt-in'
                            : 'Awaiting parent'
                          : 'Private'}
                    </Chip>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {canSuspendCareer ? (
                        p.publicSuspended ? (
                          <Button
                            type="button"
                            variant="secondary"
                            className="!min-h-9 !px-3 !text-sm"
                            disabled={busyId === p.userId}
                            onClick={() => suspend(p, false)}
                          >
                            Restore
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            className="!min-h-9 !px-3 !text-sm"
                            disabled={busyId === p.userId}
                            onClick={() => suspend(p, true)}
                          >
                            Suspend
                          </Button>
                        )
                      ) : null}
                      {canUnpublish ? (
                        <Button
                          type="button"
                          variant="danger"
                          className="!min-h-9 !px-3 !text-sm"
                          disabled={busyId === p.userId}
                          onClick={() => removePublic(p)}
                        >
                          Remove public
                        </Button>
                      ) : null}
                      {!canSuspendCareer && !canUnpublish ? (
                        <span className="text-xs text-ink-muted">View only</span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {confirmDialog}
    </AppShell>
  )
}
