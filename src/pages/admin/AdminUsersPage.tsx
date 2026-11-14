import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { toast } from '../../components/ui/Toast'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { roleLabel, type UserRole } from '../../lib/roles'

type AdminUser = {
  id: string
  username: string
  email: string | null
  role: UserRole
  status: 'active' | 'suspended' | string
  email_verified_at: string | null
  created_at: string
  emailRedacted?: boolean
}

export function AdminUsersPage() {
  const { can } = useAuth()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspend = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
    'companies.suspend',
  ])

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      if (role) params.set('role', role)
      const qs = params.toString()
      const data = await api<{ users: AdminUser[] }>(
        `/admin/users${qs ? `?${qs}` : ''}`,
      )
      setUsers(data.users)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load users.',
      )
    }
  }, [q, role])

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 200)
    return () => window.clearTimeout(t)
  }, [load])

  function setStatus(user: AdminUser, status: 'active' | 'suspended') {
    ask({
      title:
        status === 'suspended'
          ? `Suspend @${user.username}?`
          : `Reactivate @${user.username}?`,
      description:
        status === 'suspended'
          ? 'They will be signed out and blocked from logging in until reactivated.'
          : 'They will be able to sign in again.',
      confirmLabel: status === 'suspended' ? 'Suspend' : 'Reactivate',
      tone: status === 'suspended' ? 'danger' : 'primary',
      reason: {
        label: 'Reason',
        placeholder:
          status === 'suspended'
            ? 'Why is this account being suspended?'
            : 'Why is this account being reactivated?',
        helperText: 'Stored in the audit log for other staff.',
        required: status === 'suspended',
      },
      onConfirm: async (reason) => {
        setBusyId(user.id)
        try {
          await api(`/admin/users/${user.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({
              status,
              reason: reason || undefined,
            }),
          })
          toast.success({
            title: status === 'suspended' ? 'User suspended' : 'User reactivated',
            message: `@${user.username} is now ${status}.`,
          })
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError ? err.message : 'Could not update user.'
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
        title="Users"
        description="Dense, scannable list — search and filter without hunting."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Input
          label="Search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Username or email"
        />
        <Select
          label="Role"
          name="role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          options={[
            { value: '', label: 'All roles' },
            { value: 'student', label: 'Student' },
            { value: 'parent', label: 'Parent' },
            { value: 'company', label: 'Company' },
            { value: 'admin', label: 'Admin' },
            { value: 'moderator', label: 'Moderator' },
          ]}
        />
      </div>

      <div className="mt-8 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-ink-muted"
                >
                  No users match this filter.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">
                    {u.username}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {u.emailRedacted || !u.email ? '—' : u.email}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {roleLabel(u.role)}
                  </td>
                  <td className="px-4 py-3">
                    <Chip tone={u.status === 'active' ? 'success' : 'danger'}>
                      {u.status === 'active' ? 'Active' : 'Suspended'}
                    </Chip>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="tertiary"
                        className="!min-h-9 !px-3 !text-sm"
                        to={`/users/${u.id}`}
                      >
                        View
                      </Button>
                      {u.role === 'admin' || u.role === 'moderator' ? null : !canSuspend ? null : u.status === 'active' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          disabled={busyId === u.id}
                          onClick={() => setStatus(u, 'suspended')}
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          disabled={busyId === u.id}
                          onClick={() => setStatus(u, 'active')}
                        >
                          Reactivate
                        </Button>
                      )}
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
