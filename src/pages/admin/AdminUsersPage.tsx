import { Link } from 'react-router-dom'
import {
  ArrowCounterClockwiseIcon,
  EyeIcon,
  ProhibitIcon,
} from '@phosphor-icons/react'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  CellStack,
  DataTable,
  FilterSelect,
  formatDate,
  type Column,
} from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { useAuth } from '../../lib/auth'
import { roleLabel, type UserRole } from '../../lib/roles'
import { usePaginatedList } from '../../lib/usePaginatedList'
import {
  ACCOUNT_STATUS_OPTIONS,
  confirmAccountStatus,
  userStatusChip,
} from './accountShared'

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

export function AdminUsersPage() {
  const { can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspend = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
    'companies.suspend',
  ])

  const users = usePaginatedList<AdminUser>({
    queryKey: ['admin', 'users'],
    endpoint: '/admin/users',
    itemsKey: 'users',
    filterKeys: ['role', 'status'],
  })

  const columns: Column<AdminUser>[] = [
    {
      key: 'user',
      header: 'Account',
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
            <p className="text-xs text-warning">Deletes {formatDate(u.deletionDueAt)}</p>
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
      cell: (u) => <span className="text-ink-muted">{formatDate(u.created_at, true)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="All accounts"
        description="Every account on the platform across roles. Use Students, Parents or Companies for role-specific detail."
      />

      <DataTable
        list={users}
        columns={columns}
        rowKey={(u) => u.id}
        itemLabel="accounts"
        searchPlaceholder="Search username or email"
        emptyMessage="No accounts yet."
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
              options={ACCOUNT_STATUS_OPTIONS}
            />
          </>
        }
        actions={(u) => {
          const staff = u.role === 'admin' || u.role === 'moderator'
          return [
            { label: 'View profile', icon: <EyeIcon weight="bold" />, to: `/users/${u.id}` },
            {
              label: 'Reactivate',
              icon: <ArrowCounterClockwiseIcon weight="bold" />,
              hidden: staff || !canSuspend || u.status !== 'suspended',
              onSelect: () => confirmAccountStatus(ask, u, 'active', users.refresh),
            },
            {
              label: 'Suspend',
              icon: <ProhibitIcon weight="bold" />,
              tone: 'danger',
              hidden: staff || !canSuspend || u.status !== 'active',
              onSelect: () => confirmAccountStatus(ask, u, 'suspended', users.refresh),
            },
          ]
        }}
      />
      {confirmDialog}
    </>
  )
}
