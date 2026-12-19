import { Link } from 'react-router-dom'
import {
  ArrowCounterClockwiseIcon,
  CrownSimpleIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  ProhibitIcon,
  StudentIcon,
  TrashIcon,
  UserCheckIcon,
} from '@phosphor-icons/react'
import { Avatar } from '../../components/ui/Avatar'
import { Chip } from '../../components/ui/Chip'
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
  ageFromDob,
  confirmAccountStatus,
  userStatusChip,
} from './accountShared'

type LinkedAccount = {
  id: string
  username: string
  displayName: string | null
  status: string
}

type StudentRow = {
  id: string
  username: string
  displayName: string | null
  email: string | null
  emailRedacted?: boolean
  emailVerifiedAt?: string | null
  dateOfBirth?: string | null
  parentEmail?: string | null
  status: string
  major: string | null
  isPremium: boolean
  career: 'public' | 'private' | 'suspended'
  parents: LinkedAccount[]
  deletionDueAt: string | null
  createdAt: string
  pictureUrl: string | null
}

type StudentStats = {
  all: number
  active: number
  premium: number
  deleted: number
  pendingDeletion: number
}

const STAT_FILTERS: Record<string, Record<string, string>> = {
  all: {},
  active: { status: 'active' },
  premium: { premium: 'true' },
  deleted: { status: 'deleted' },
}

function activeStat(filters: Record<string, string>) {
  if (filters.premium === 'true' && !filters.status) return 'premium'
  if (filters.premium) return undefined
  if (filters.status === 'active') return 'active'
  if (filters.status === 'deleted') return 'deleted'
  if (!filters.status) return 'all'
  return undefined
}

function GuardianCell({ s }: { s: StudentRow }) {
  if (s.parents.length > 0) {
    return (
      <ul className="space-y-1">
        {s.parents.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-1.5">
            <Link
              to={`/parents/${p.id}`}
              className="font-medium text-ink hover:underline"
            >
              {p.displayName || `@${p.username}`}
            </Link>
            {p.status !== 'confirmed' ? (
              <Chip tone="waiting">{p.status}</Chip>
            ) : null}
          </li>
        ))}
      </ul>
    )
  }
  if (s.parentEmail) {
    return (
      <span className="text-xs text-ink-muted">
        Invited <span className="break-all">{s.parentEmail}</span>
      </span>
    )
  }
  return <span className="text-ink-subtle">None</span>
}

export function AdminStudentsPage() {
  const { can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspend = can(['users.suspend', 'students.suspend'])

  const list = usePaginatedList<StudentRow>({
    queryKey: ['admin', 'students'],
    endpoint: '/admin/students',
    itemsKey: 'students',
    filterKeys: ['status', 'premium'],
  })
  const stats = list.raw?.stats as StudentStats | undefined

  const columns: Column<StudentRow>[] = [
    {
      key: 'student',
      header: 'Student',
      className: 'min-w-[14rem]',
      cell: (s) => (
        <div className="flex items-center gap-3">
          <Avatar
            src={s.pictureUrl}
            name={s.displayName || s.username}
            size="sm"
          />
          <div className="min-w-0">
            <Link
              to={`/students/${s.id}`}
              className="block truncate font-medium text-ink hover:underline"
            >
              {s.displayName || `@${s.username}`}
            </Link>
            <p className="truncate text-xs text-ink-muted">
              @{s.username}
              {s.emailRedacted || !s.email ? '' : ` · ${s.email}`}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'profile',
      header: 'Major · Age',
      hideBelow: 'md',
      cell: (s) => {
        const age = ageFromDob(s.dateOfBirth)
        return (
          <div className="text-ink-muted">
            <p className="text-ink">{s.major || '—'}</p>
            {age != null ? <p className="text-xs">{age} years old</p> : null}
          </div>
        )
      },
    },
    {
      key: 'guardian',
      header: 'Parent / guardian',
      cell: (s) => <GuardianCell s={s} />,
    },
    {
      key: 'premium',
      header: 'Plan',
      cell: (s) =>
        s.isPremium ? (
          <Chip tone="success">Premium</Chip>
        ) : (
          <span className="text-ink-muted">Free</span>
        ),
    },
    {
      key: 'career',
      header: 'Career page',
      hideBelow: 'lg',
      cell: (s) =>
        s.career === 'public' ? (
          <Chip tone="success">Public</Chip>
        ) : s.career === 'suspended' ? (
          <Chip tone="danger">Suspended</Chip>
        ) : (
          <span className="text-ink-muted">Private</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (s) => (
        <div className="space-y-1">
          {userStatusChip(s.status)}
          {s.deletionDueAt ? (
            <p className="text-xs text-warning">
              Deletes {formatDate(s.deletionDueAt)}
            </p>
          ) : null}
          {s.emailVerifiedAt === null ? (
            <p className="text-xs text-ink-subtle">Email unverified</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'whitespace-nowrap',
      hideBelow: 'sm',
      cell: (s) => (
        <span className="text-ink-muted">{formatDate(s.createdAt)}</span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Students"
        description="Every student account, their guardians, plan and career page status."
      />

      <StatCards
        label="Student totals"
        loading={list.isLoading}
        active={activeStat(list.filters)}
        onSelect={(key) => list.setFilters(STAT_FILTERS[key] ?? {})}
        items={[
          {
            key: 'all',
            label: 'All students',
            value: stats?.all,
            icon: StudentIcon,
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
            key: 'premium',
            label: 'Premium',
            value: stats?.premium,
            icon: CrownSimpleIcon,
            tone: 'warning',
          },
          {
            key: 'deleted',
            label: 'Deleted',
            value: stats?.deleted,
            icon: TrashIcon,
            tone: 'neutral',
            hint: stats?.pendingDeletion
              ? `+${stats.pendingDeletion} scheduled for deletion`
              : undefined,
          },
        ]}
      />

      <DataTable
        list={list}
        columns={columns}
        rowKey={(s) => s.id}
        itemLabel="students"
        searchPlaceholder="Search name, username, email or major"
        emptyMessage="No students yet."
        filters={
          <>
            <FilterSelect
              label="Status"
              value={list.filters.status}
              onChange={(v) => list.setFilter('status', v)}
              options={ACCOUNT_STATUS_OPTIONS}
            />
            <FilterSelect
              label="Plan"
              value={list.filters.premium}
              onChange={(v) => list.setFilter('premium', v)}
              options={[
                { value: '', label: 'All plans' },
                { value: 'true', label: 'Premium' },
                { value: 'false', label: 'Free' },
              ]}
            />
          </>
        }
        actions={(s) => [
          {
            label: 'View profile',
            icon: <EyeIcon weight="bold" />,
            to: `/students/${s.id}`,
          },
          {
            label: 'Email student',
            icon: <EnvelopeSimpleIcon weight="bold" />,
            hidden: !s.email,
            href: `mailto:${s.email ?? ''}`,
          },
          {
            label: 'Reactivate',
            icon: <ArrowCounterClockwiseIcon weight="bold" />,
            hidden: !canSuspend || s.status !== 'suspended',
            onSelect: () =>
              confirmAccountStatus(ask, s, 'active', list.refresh),
          },
          {
            label: 'Suspend',
            icon: <ProhibitIcon weight="bold" />,
            tone: 'danger',
            hidden: !canSuspend || s.status !== 'active',
            onSelect: () =>
              confirmAccountStatus(ask, s, 'suspended', list.refresh),
          },
        ]}
      />
      {confirmDialog}
    </>
  )
}
