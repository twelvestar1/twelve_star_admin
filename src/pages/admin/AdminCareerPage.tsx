import { Link } from 'react-router-dom'
import {
  ArrowCounterClockwiseIcon,
  ArrowSquareOutIcon,
  EyeIcon,
  GlobeXIcon,
  ProhibitIcon,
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
import { toast } from '../../components/ui/Toast'
import { APP_CONFIG } from '../../config/app'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { usePaginatedList } from '../../lib/usePaginatedList'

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
  updatedAt?: string
  emailRedacted?: boolean
}

function visibilityChip(p: CareerRow) {
  if (p.publicSuspended) return <Chip tone="danger">Suspended</Chip>
  if (!p.isPublic) return <Chip tone="neutral">Private</Chip>
  return p.publicParentApproved ? (
    <Chip tone="success">Public opt-in</Chip>
  ) : (
    <Chip tone="waiting">Awaiting parent</Chip>
  )
}

export function AdminCareerPage() {
  const { can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canSuspendCareer = can('career.suspend')
  const canUnpublish = can('career.unpublish')

  const profiles = usePaginatedList<CareerRow>({
    queryKey: ['admin', 'career'],
    endpoint: '/admin/career',
    itemsKey: 'profiles',
    filterKeys: ['visibility'],
  })

  function patchProfile(
    row: CareerRow,
    body: Record<string, unknown>,
    success: { title: string; message: string },
  ) {
    return async (reason?: string) => {
      try {
        await api(`/admin/career/${row.userId}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...body, reason: reason! }),
        })
        toast.success(success)
        await profiles.refresh()
      } catch (err) {
        toast.error(
          err instanceof ApiError ? err.message : 'Could not update profile.',
        )
      }
    }
  }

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
      onConfirm: patchProfile(
        row,
        { publicSuspended: nextSuspend },
        {
          title: nextSuspend ? 'Profile suspended' : 'Profile restored',
          message: `${row.displayName}’s public career visibility was updated.`,
        },
      ),
    })
  }

  function removePublic(row: CareerRow) {
    ask({
      title: `Remove ${row.displayName} from public?`,
      description: 'This turns off public visibility and suspends the profile.',
      confirmLabel: 'Remove public',
      tone: 'danger',
      reason: {
        label: 'Reason',
        placeholder: 'Why is this profile being removed from public view?',
        helperText: 'Required for the audit log.',
        required: true,
      },
      onConfirm: patchProfile(
        row,
        { isPublic: false, publicSuspended: true },
        {
          title: 'Removed from public',
          message: `${row.displayName}’s career page is no longer public.`,
        },
      ),
    })
  }

  const columns: Column<CareerRow>[] = [
    {
      key: 'student',
      header: 'Student',
      cell: (p) => (
        <CellStack
          primary={
            <Link to={`/students/${p.userId}`} className="hover:underline">
              {p.displayName || `@${p.username}`}
            </Link>
          }
          secondary={[`@${p.username}`, p.email].filter(Boolean).join(' · ')}
        />
      ),
    },
    {
      key: 'headline',
      header: 'Headline',
      hideBelow: 'lg',
      cell: (p) => <ExpandableText text={p.headline} />,
    },
    {
      key: 'slug',
      header: 'Public URL',
      hideBelow: 'md',
      cell: (p) => (
        <span className="whitespace-nowrap text-ink-muted">/career/{p.publicSlug}</span>
      ),
    },
    {
      key: 'visibility',
      header: 'Visibility',
      cell: (p) => visibilityChip(p),
    },
    {
      key: 'account',
      header: 'Account',
      hideBelow: 'md',
      cell: (p) => (
        <Chip tone={p.userStatus === 'active' ? 'success' : 'danger'}>
          {p.userStatus}
        </Chip>
      ),
    },
    {
      key: 'updated',
      header: 'Updated',
      className: 'whitespace-nowrap',
      hideBelow: 'lg',
      cell: (p) => <span className="text-ink-muted">{formatDate(p.updatedAt)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="Career profiles"
        description="Suspend or remove public career-page entries. Actions are audit-logged."
      />

      <DataTable
        list={profiles}
        columns={columns}
        rowKey={(p) => p.userId}
        itemLabel="profiles"
        searchPlaceholder="Search username, name or slug"
        emptyMessage="No student profiles yet."
        filters={
          <FilterSelect
            label="Visibility"
            value={profiles.filters.visibility}
            onChange={(v) => profiles.setFilter('visibility', v)}
            options={[
              { value: '', label: 'All' },
              { value: 'public', label: 'Public' },
              { value: 'private', label: 'Private' },
              { value: 'suspended', label: 'Suspended' },
            ]}
          />
        }
        actions={(p) => [
          {
            label: 'View student',
            icon: <EyeIcon weight="bold" />,
            to: `/students/${p.userId}`,
          },
          {
            label: 'Open public page',
            icon: <ArrowSquareOutIcon weight="bold" />,
            href: `${APP_CONFIG.mainAppUrl}/career/${p.publicSlug}`,
            hidden: !p.isPublic || p.publicSuspended,
          },
          {
            label: 'Restore',
            icon: <ArrowCounterClockwiseIcon weight="bold" />,
            hidden: !canSuspendCareer || !p.publicSuspended,
            onSelect: () => suspend(p, false),
          },
          {
            label: 'Suspend',
            icon: <ProhibitIcon weight="bold" />,
            tone: 'danger',
            hidden: !canSuspendCareer || p.publicSuspended,
            onSelect: () => suspend(p, true),
          },
          {
            label: 'Remove from public',
            icon: <GlobeXIcon weight="bold" />,
            tone: 'danger',
            hidden: !canUnpublish || (!p.isPublic && p.publicSuspended),
            onSelect: () => removePublic(p),
          },
        ]}
      />
      {confirmDialog}
    </>
  )
}
