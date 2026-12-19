import { Link } from 'react-router-dom'
import {
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
  EyeIcon,
  ProhibitIcon,
  XCircleIcon,
} from '@phosphor-icons/react'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  CellStack,
  DataTable,
  ExpandableText,
  FilterSelect,
  formatDate,
  type Column,
} from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { Tabs, useUrlTab } from '../../components/ui/Tabs'
import { toast } from '../../components/ui/Toast'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { roleLabel, type UserRole } from '../../lib/roles'
import { usePaginatedList } from '../../lib/usePaginatedList'

type AdminUser = {
  id: string
  username: string
  email: string | null
  role: UserRole
  status: 'active' | 'suspended' | string
  email_verified_at: string | null
  twoFaEnabled?: boolean
  deletionDueAt?: string | null
  created_at: string
  emailRedacted?: boolean
}

type ParentUnlinkRequest = {
  id: string
  studentId: string
  studentDisplayName?: string | null
  studentUsername?: string | null
  studentEmail?: string | null
  parentId?: string
  parentUsername?: string | null
  parentEmail?: string | null
  reason?: string | null
  status: 'pending' | 'approved' | 'declined' | string
  reviewNote?: string | null
  reviewedAt?: string | null
  createdAt: string
}

const TABS = ['users', 'unlink-requests'] as const

function userStatusChip(status: string) {
  switch (status) {
    case 'active':
      return <Chip tone="success">Active</Chip>
    case 'suspended':
      return <Chip tone="danger">Suspended</Chip>
    case 'pending_deletion':
      return <Chip tone="waiting">Pending deletion</Chip>
    case 'deleted':
      return <Chip tone="neutral">Deleted</Chip>
    default:
      return <Chip tone="neutral">{status}</Chip>
  }
}

function requestStatusChip(status: string) {
  if (status === 'approved') return <Chip tone="success">Approved</Chip>
  if (status === 'declined') return <Chip tone="danger">Declined</Chip>
  return <Chip tone="waiting">Pending</Chip>
}

export function AdminUsersPage() {
  const { can } = useAuth()
  const [tab, setTab] = useUrlTab(TABS, 'users')
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspend = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
    'companies.suspend',
  ])
  const canDecideUnlink = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
  ])

  const users = usePaginatedList<AdminUser>({
    queryKey: ['admin', 'users'],
    endpoint: '/admin/users',
    itemsKey: 'users',
    filterKeys: ['role', 'status'],
    enabled: tab === 'users',
  })

  const requests = usePaginatedList<ParentUnlinkRequest>({
    queryKey: ['admin', 'parent-unlink-requests'],
    endpoint: '/admin/parent-unlink-requests',
    itemsKey: 'requests',
    filterKeys: ['status'],
    paramPrefix: 'r.',
  })
  const pendingCount =
    typeof requests.raw?.pendingCount === 'number'
      ? requests.raw.pendingCount
      : requests.items.filter((r) => r.status === 'pending').length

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
        try {
          await api(`/admin/users/${user.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status, reason: reason || undefined }),
          })
          toast.success({
            title: status === 'suspended' ? 'User suspended' : 'User reactivated',
            message: `@${user.username} is now ${status}.`,
          })
          await users.refresh()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not update user.',
          )
        }
      },
    })
  }

  function decideUnlinkRequest(
    req: ParentUnlinkRequest,
    decision: 'approve' | 'decline',
  ) {
    const studentLabel =
      req.studentDisplayName ||
      (req.studentUsername
        ? `@${req.studentUsername}`
        : req.studentEmail || 'this student')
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
        try {
          await api(`/admin/parent-unlink-requests/${req.id}/decision`, {
            method: 'POST',
            body: JSON.stringify({ decision }),
          })
          toast.success(
            decision === 'approve'
              ? 'Guardian unlinked and request approved.'
              : 'Guardian removal request declined.',
          )
          await requests.refresh()
        } catch (err) {
          toast.error(
            err instanceof ApiError
              ? err.message
              : 'Could not process guardian removal request.',
          )
        }
      },
    })
  }

  const userColumns: Column<AdminUser>[] = [
    {
      key: 'user',
      header: 'User',
      cell: (u) => (
        <CellStack
          primary={
            <Link to={`/users/${u.id}`} className="hover:underline">
              @{u.username}
            </Link>
          }
          secondary={u.emailRedacted || !u.email ? 'Email hidden' : u.email}
        />
      ),
    },
    {
      key: 'role',
      header: 'Role',
      cell: (u) => <span className="text-ink-muted">{roleLabel(u.role)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (u) => (
        <div className="space-y-1">
          {userStatusChip(u.status)}
          {u.deletionDueAt ? (
            <p className="text-xs text-warning">
              Deletes {formatDate(u.deletionDueAt)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'verified',
      header: 'Email verified',
      hideBelow: 'md',
      cell: (u) =>
        u.emailRedacted ? (
          <span className="text-ink-subtle">—</span>
        ) : u.email_verified_at ? (
          <span className="text-ink-muted">{formatDate(u.email_verified_at)}</span>
        ) : (
          <Chip tone="waiting">Not verified</Chip>
        ),
    },
    {
      key: 'twofa',
      header: '2FA',
      hideBelow: 'lg',
      cell: (u) =>
        u.twoFaEnabled == null ? (
          <span className="text-ink-subtle">—</span>
        ) : u.twoFaEnabled ? (
          <Chip tone="success">On</Chip>
        ) : (
          <span className="text-ink-muted">Off</span>
        ),
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'whitespace-nowrap',
      cell: (u) => (
        <span className="text-ink-muted">{formatDate(u.created_at, true)}</span>
      ),
    },
  ]

  const requestColumns: Column<ParentUnlinkRequest>[] = [
    {
      key: 'student',
      header: 'Student',
      cell: (r) => (
        <CellStack
          primary={
            <Link to={`/users/${r.studentId}`} className="hover:underline">
              {r.studentDisplayName ||
                (r.studentUsername ? `@${r.studentUsername}` : r.studentEmail || r.studentId)}
            </Link>
          }
          secondary={[r.studentUsername ? `@${r.studentUsername}` : null, r.studentEmail]
            .filter(Boolean)
            .join(' · ')}
        />
      ),
    },
    {
      key: 'guardian',
      header: 'Linked guardian',
      cell: (r) => (
        <CellStack
          primary={
            r.parentId ? (
              <Link to={`/users/${r.parentId}`} className="hover:underline">
                {r.parentUsername ? `@${r.parentUsername}` : r.parentEmail || '—'}
              </Link>
            ) : (
              r.parentUsername ? `@${r.parentUsername}` : r.parentEmail || '—'
            )
          }
          secondary={r.parentUsername ? r.parentEmail : null}
        />
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      cell: (r) => <ExpandableText text={r.reason?.trim() || null} />,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => (
        <div className="space-y-1">
          {requestStatusChip(r.status)}
          {r.reviewedAt ? (
            <p className="text-xs text-ink-subtle">
              Reviewed {formatDate(r.reviewedAt)}
            </p>
          ) : null}
          {r.reviewNote ? (
            <ExpandableText text={r.reviewNote} className="text-xs" />
          ) : null}
        </div>
      ),
    },
    {
      key: 'requested',
      header: 'Requested',
      className: 'whitespace-nowrap',
      cell: (r) => (
        <span className="text-ink-muted">{formatDate(r.createdAt, true)}</span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Users"
        description="Search, filter and manage every account on the platform."
      />

      <Tabs
        label="User management views"
        active={tab}
        onChange={setTab}
        items={[
          { key: 'users', label: 'All users', count: users.pagination.total || null },
          {
            key: 'unlink-requests',
            label: 'Guardian removal requests',
            count: pendingCount || null,
          },
        ]}
      />

      {tab === 'users' ? (
        <DataTable
          list={users}
          columns={userColumns}
          rowKey={(u) => u.id}
          itemLabel="users"
          searchPlaceholder="Search username or email"
          emptyMessage="No users yet."
          filters={
            <>
              <FilterSelect
                label="Role"
                value={users.filters.role}
                onChange={(v) => users.setFilter('role', v)}
                options={[
                  { value: '', label: 'All roles' },
                  { value: 'student', label: 'Student' },
                  { value: 'parent', label: 'Parent' },
                  { value: 'company', label: 'Company' },
                  { value: 'admin', label: 'Admin' },
                  { value: 'moderator', label: 'Moderator' },
                ]}
              />
              <FilterSelect
                label="Status"
                value={users.filters.status}
                onChange={(v) => users.setFilter('status', v)}
                options={[
                  { value: '', label: 'All statuses' },
                  { value: 'active', label: 'Active' },
                  { value: 'suspended', label: 'Suspended' },
                  { value: 'pending_deletion', label: 'Pending deletion' },
                ]}
              />
            </>
          }
          actions={(u) => {
            const staff = u.role === 'admin' || u.role === 'moderator'
            return [
              {
                label: 'View profile',
                icon: <EyeIcon weight="bold" />,
                to: `/users/${u.id}`,
              },
              {
                label: 'Reactivate',
                icon: <ArrowCounterClockwiseIcon weight="bold" />,
                hidden: staff || !canSuspend || u.status !== 'suspended',
                onSelect: () => setStatus(u, 'active'),
              },
              {
                label: 'Suspend',
                icon: <ProhibitIcon weight="bold" />,
                tone: 'danger',
                hidden: staff || !canSuspend || u.status !== 'active',
                onSelect: () => setStatus(u, 'suspended'),
              },
            ]
          }}
        />
      ) : (
        <DataTable
          list={requests}
          columns={requestColumns}
          rowKey={(r) => r.id}
          itemLabel="requests"
          searchPlaceholder="Search student or guardian"
          emptyMessage="No guardian removal requests yet."
          filters={
            <FilterSelect
              label="Status"
              value={requests.filters.status}
              onChange={(v) => requests.setFilter('status', v)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'approved', label: 'Approved' },
                { value: 'declined', label: 'Declined' },
              ]}
            />
          }
          actions={(r) => [
            {
              label: 'View student',
              icon: <EyeIcon weight="bold" />,
              to: `/users/${r.studentId}`,
            },
            {
              label: 'Decline request',
              icon: <XCircleIcon weight="bold" />,
              hidden: r.status !== 'pending' || !canDecideUnlink,
              onSelect: () => decideUnlinkRequest(r, 'decline'),
            },
            {
              label: 'Approve & unlink',
              icon: <CheckCircleIcon weight="bold" />,
              tone: 'danger',
              hidden: r.status !== 'pending' || !canDecideUnlink,
              onSelect: () => decideUnlinkRequest(r, 'approve'),
            },
          ]}
        />
      )}
      {confirmDialog}
    </>
  )
}
