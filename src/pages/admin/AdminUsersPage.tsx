import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { formatDateTime } from '../../lib/dates'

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

type ParentUnlinkRequest = {
  id: string
  studentId: string
  studentDisplayName?: string | null
  studentUsername?: string | null
  studentEmail?: string | null
  displayName?: string | null
  username?: string | null
  email?: string | null
  parentId?: string
  parentUsername?: string | null
  parentEmail?: string | null
  reason?: string | null
  status: 'pending' | 'approved' | 'declined' | string
  createdAt: string
}

type UsersTab = 'users' | 'unlink-requests'

export function AdminUsersPage() {
  const { can } = useAuth()
  const [activeTab, setActiveTab] = useState<UsersTab>('users')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [unlinkRequests, setUnlinkRequests] = useState<ParentUnlinkRequest[]>(
    [],
  )
  const [unlinkLoading, setUnlinkLoading] = useState(false)
  const [unlinkError, setUnlinkError] = useState<string | null>(null)
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspend = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
    'companies.suspend',
  ])
  const canEditUsers = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
  ])
  const pendingUnlinkCount = unlinkRequests.filter(
    (r) => r.status === 'pending',
  ).length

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

  const loadUnlinkRequests = useCallback(async () => {
    setUnlinkLoading(true)
    try {
      const data = await api<{ requests: ParentUnlinkRequest[] }>(
        '/admin/parent-unlink-requests',
      )
      setUnlinkRequests(data.requests ?? [])
      setUnlinkError(null)
    } catch (err) {
      setUnlinkError(
        err instanceof ApiError
          ? err.message
          : 'Could not load guardian removal requests.',
      )
    } finally {
      setUnlinkLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 200)
    return () => window.clearTimeout(t)
  }, [load])

  useEffect(() => {
    void loadUnlinkRequests()
  }, [loadUnlinkRequests])

  function decideUnlinkRequest(
    req: ParentUnlinkRequest,
    decision: 'approve' | 'decline',
  ) {
    const studentLabel =
      req.studentDisplayName ||
      req.displayName ||
      (req.studentUsername || req.username
        ? `@${req.studentUsername || req.username}`
        : req.studentEmail || req.email || 'this student')
    const guardianLabel = req.parentUsername
      ? `@${req.parentUsername}`
      : req.parentEmail || 'this guardian'

    ask({
      title:
        decision === 'approve'
          ? 'Approve & unlink guardian?'
          : 'Decline removal request?',
      description:
        decision === 'approve' ? (
          <>
            This will unlink <strong>{guardianLabel}</strong> from{' '}
            <strong>{studentLabel}</strong>.
          </>
        ) : (
          <>
            <strong>{guardianLabel}</strong> will remain linked to{' '}
            <strong>{studentLabel}</strong>.
          </>
        ),
      confirmLabel:
        decision === 'approve' ? 'Approve & unlink' : 'Decline request',
      tone: decision === 'approve' ? 'danger' : 'primary',
      onConfirm: async () => {
        setDecidingId(req.id)
        try {
          await api(`/admin/parent-unlink-requests/${req.id}/decision`, {
            method: 'POST',
            body: JSON.stringify({ decision }),
          })
          const nextStatus = decision === 'approve' ? 'approved' : 'declined'
          setUnlinkRequests((prev) =>
            prev.map((item) =>
              item.id === req.id ? { ...item, status: nextStatus } : item,
            ),
          )
          toast.success(
            decision === 'approve'
              ? 'Guardian unlinked and request approved.'
              : 'Guardian removal request declined.',
          )
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Could not process guardian removal request.'
          setUnlinkError(message)
          toast.error(message)
        } finally {
          setDecidingId(null)
        }
      },
    })
  }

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

      <div
        role="tablist"
        aria-label="User management views"
        className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'users'
              ? 'bg-ink text-surface'
              : 'text-ink-muted hover:bg-paper hover:text-ink'
          }`}
        >
          All users
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'unlink-requests'}
          onClick={() => setActiveTab('unlink-requests')}
          className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'unlink-requests'
              ? 'bg-ink text-surface'
              : 'text-ink-muted hover:bg-paper hover:text-ink'
          }`}
        >
          <span>Guardian removal requests</span>
          {pendingUnlinkCount > 0 ? (
            <span
              className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                activeTab === 'unlink-requests'
                  ? 'bg-surface/20 text-surface'
                  : 'bg-warning-subtle text-warning'
              }`}
            >
              {pendingUnlinkCount}
            </span>
          ) : null}
        </button>
      </div>

      {activeTab === 'users' ? (
        <>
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
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-ink-muted"
                    >
                      No users match this filter.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr
                      key={u.id}
                      className="border-b border-line last:border-0"
                    >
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
                        <Chip
                          tone={u.status === 'active' ? 'success' : 'danger'}
                        >
                          {u.status === 'active' ? 'Active' : 'Suspended'}
                        </Chip>
                      </td>
                      <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                        {formatDateTime(u.created_at)}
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
                          {u.role === 'admin' ||
                          u.role === 'moderator' ? null : !canSuspend ? null : u.status ===
                            'active' ? (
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
        </>
      ) : (
        <div className="mt-6">
          {unlinkError ? (
            <p className="mb-4 text-sm text-danger" role="alert">
              {unlinkError}
            </p>
          ) : null}

          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Linked guardian</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Requested</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {unlinkLoading && unlinkRequests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-ink-muted"
                    >
                      Loading guardian removal requests…
                    </td>
                  </tr>
                ) : unlinkRequests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-ink-muted"
                    >
                      No guardian removal requests yet.
                    </td>
                  </tr>
                ) : (
                  unlinkRequests.map((r) => {
                    const studentName = r.studentDisplayName || r.displayName
                    const studentUsername = r.studentUsername || r.username
                    const studentEmail = r.studentEmail || r.email
                    const statusTone =
                      r.status === 'approved'
                        ? 'success'
                        : r.status === 'declined'
                          ? 'danger'
                          : 'waiting'
                    const statusLabel =
                      r.status === 'approved'
                        ? 'Approved'
                        : r.status === 'declined'
                          ? 'Declined'
                          : 'Pending'

                    return (
                      <tr
                        key={r.id}
                        className="border-b border-line last:border-0"
                      >
                        <td className="px-4 py-3">
                          <Link
                            to={`/users/${r.studentId}`}
                            className="font-medium text-ink hover:underline"
                          >
                            {studentName ||
                              (studentUsername
                                ? `@${studentUsername}`
                                : studentEmail || r.studentId)}
                          </Link>
                          <div className="text-xs text-ink-muted">
                            {studentUsername ? `@${studentUsername}` : null}
                            {studentUsername && studentEmail ? ' · ' : null}
                            {studentEmail || null}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-ink">
                            {r.parentUsername
                              ? `@${r.parentUsername}`
                              : r.parentEmail || '—'}
                          </div>
                          {r.parentUsername && r.parentEmail ? (
                            <div className="text-xs text-ink-muted">
                              {r.parentEmail}
                            </div>
                          ) : null}
                        </td>
                        <td className="max-w-xs px-4 py-3 text-ink-muted">
                          {r.reason?.trim() ? r.reason : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <Chip tone={statusTone}>{statusLabel}</Chip>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          {r.status === 'pending' && canEditUsers ? (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="secondary"
                                className="!min-h-9 !px-3 !text-sm"
                                disabled={decidingId === r.id}
                                onClick={() =>
                                  decideUnlinkRequest(r, 'approve')
                                }
                              >
                                Approve & unlink
                              </Button>
                              <Button
                                type="button"
                                variant="tertiary"
                                className="!min-h-9 !px-3 !text-sm"
                                disabled={decidingId === r.id}
                                onClick={() =>
                                  decideUnlinkRequest(r, 'decline')
                                }
                              >
                                Decline
                              </Button>
                            </div>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {confirmDialog}
    </AppShell>
  )
}
