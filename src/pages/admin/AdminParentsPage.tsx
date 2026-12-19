import { Link } from 'react-router-dom'
import {
  ArrowCounterClockwiseIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  LinkSimpleIcon,
  ProhibitIcon,
  UserCheckIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react'
import { Avatar } from '../../components/ui/Avatar'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
  DataTable,
  FilterSelect,
  formatDate,
  type Column,
} from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatCards } from '../../components/ui/StatCards'
import { useAuth } from '../../lib/auth'
import { usePaginatedList } from '../../lib/usePaginatedList'
import {
  ACCOUNT_STATUS_OPTIONS,
  confirmAccountStatus,
  linkStatusChip,
  userStatusChip,
} from './accountShared'

type ParentRow = {
  id: string
  username: string
  displayName: string | null
  email: string | null
  emailRedacted?: boolean
  emailVerifiedAt?: string | null
  status: string
  children: Array<{
    id: string
    username: string
    displayName: string | null
    status: string
  }>
  deletionDueAt: string | null
  createdAt: string
  pictureUrl: string | null
}

type ParentStats = {
  all: number
  active: number
  linked: number
  suspended: number
}

const STAT_FILTERS: Record<string, Record<string, string>> = {
  all: {},
  active: { status: 'active' },
  linked: { linked: 'true' },
  suspended: { status: 'suspended' },
}

function activeStat(filters: Record<string, string>) {
  if (filters.linked === 'true' && !filters.status) return 'linked'
  if (filters.linked) return undefined
  if (filters.status === 'active') return 'active'
  if (filters.status === 'suspended') return 'suspended'
  if (!filters.status) return 'all'
  return undefined
}

export function AdminParentsPage() {
  const { can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspend = can(['users.suspend', 'parents.suspend'])

  const list = usePaginatedList<ParentRow>({
    queryKey: ['admin', 'parents'],
    endpoint: '/admin/parents',
    itemsKey: 'parents',
    filterKeys: ['status', 'linked'],
  })
  const stats = list.raw?.stats as ParentStats | undefined

  const columns: Column<ParentRow>[] = [
    {
      key: 'parent',
      header: 'Parent / guardian',
      className: 'min-w-[14rem]',
      cell: (p) => (
        <div className="flex items-center gap-3">
          <Avatar
            src={p.pictureUrl}
            name={p.displayName || p.username}
            size="sm"
          />
          <div className="min-w-0">
            <Link
              to={`/parents/${p.id}`}
              className="block truncate font-medium text-ink hover:underline"
            >
              {p.displayName || `@${p.username}`}
            </Link>
            <p className="truncate text-xs text-ink-muted">
              @{p.username}
              {p.emailRedacted || !p.email ? '' : ` · ${p.email}`}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'children',
      header: 'Linked students',
      cell: (p) =>
        p.children.length === 0 ? (
          <span className="text-ink-subtle">None</span>
        ) : (
          <ul className="space-y-1">
            {p.children.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-1.5">
                <Link
                  to={`/students/${c.id}`}
                  className="font-medium text-ink hover:underline"
                >
                  {c.displayName || `@${c.username}`}
                </Link>
                {c.status !== 'confirmed' ? linkStatusChip(c.status) : null}
              </li>
            ))}
          </ul>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (p) => (
        <div className="space-y-1">
          {userStatusChip(p.status)}
          {p.deletionDueAt ? (
            <p className="text-xs text-warning">
              Deletes {formatDate(p.deletionDueAt)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'verified',
      header: 'Email verified',
      hideBelow: 'md',
      cell: (p) =>
        p.emailRedacted ? (
          <span className="text-ink-subtle">—</span>
        ) : p.emailVerifiedAt ? (
          <span className="text-ink-muted">
            {formatDate(p.emailVerifiedAt)}
          </span>
        ) : (
          <span className="text-warning">Not verified</span>
        ),
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'whitespace-nowrap',
      hideBelow: 'sm',
      cell: (p) => (
        <span className="text-ink-muted">{formatDate(p.createdAt)}</span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Parents & guardians"
        description="Guardian accounts and the students they are linked to."
      />

      <StatCards
        label="Parent totals"
        loading={list.isLoading}
        active={activeStat(list.filters)}
        onSelect={(key) => list.setFilters(STAT_FILTERS[key] ?? {})}
        items={[
          {
            key: 'all',
            label: 'All parents',
            value: stats?.all,
            icon: UsersThreeIcon,
            tone: 'brand',
          },
          {
            key: 'active',
            label: 'Active',
            value: stats?.active,
            icon: UserCheckIcon,
            tone: 'success',
          },
          {
            key: 'linked',
            label: 'Linked to a student',
            value: stats?.linked,
            icon: LinkSimpleIcon,
            tone: 'info',
          },
          {
            key: 'suspended',
            label: 'Suspended',
            value: stats?.suspended,
            icon: ProhibitIcon,
            tone: 'danger',
          },
        ]}
      />

      <DataTable
        list={list}
        columns={columns}
        rowKey={(p) => p.id}
        itemLabel="parents"
        searchPlaceholder="Search name, username or email"
        emptyMessage="No parent accounts yet."
        filters={
          <>
            <FilterSelect
              label="Status"
              value={list.filters.status}
              onChange={(v) => list.setFilter('status', v)}
              options={ACCOUNT_STATUS_OPTIONS}
            />
            <FilterSelect
              label="Linked"
              value={list.filters.linked}
              onChange={(v) => list.setFilter('linked', v)}
              options={[
                { value: '', label: 'Any' },
                { value: 'true', label: 'Linked to a student' },
                { value: 'false', label: 'Not linked' },
              ]}
            />
          </>
        }
        actions={(p) => [
          {
            label: 'View profile',
            icon: <EyeIcon weight="bold" />,
            to: `/parents/${p.id}`,
          },
          {
            label: 'Email parent',
            icon: <EnvelopeSimpleIcon weight="bold" />,
            hidden: !p.email,
            href: `mailto:${p.email ?? ''}`,
          },
          {
            label: 'Reactivate',
            icon: <ArrowCounterClockwiseIcon weight="bold" />,
            hidden: !canSuspend || p.status !== 'suspended',
            onSelect: () =>
              confirmAccountStatus(ask, p, 'active', list.refresh),
          },
          {
            label: 'Suspend',
            icon: <ProhibitIcon weight="bold" />,
            tone: 'danger',
            hidden: !canSuspend || p.status !== 'active',
            onSelect: () =>
              confirmAccountStatus(ask, p, 'suspended', list.refresh),
          },
        ]}
      />
      {confirmDialog}
    </>
  )
}
