import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CheckCircleIcon, EyeIcon, XCircleIcon } from '@phosphor-icons/react'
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
import { ApiError, api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { queryKeys } from '../../lib/queryClient'
import { usePaginatedList } from '../../lib/usePaginatedList'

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

function requestStatusChip(status: string) {
  if (status === 'approved') return <Chip tone="success">Approved</Chip>
  if (status === 'declined') return <Chip tone="danger">Declined</Chip>
  return <Chip tone="waiting">Pending</Chip>
}

export function AdminGuardianRequestsPage() {
  const { can } = useAuth()
  const queryClient = useQueryClient()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canDecide = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
  ])

  const list = usePaginatedList<ParentUnlinkRequest>({
    queryKey: queryKeys.guardianRequests,
    endpoint: '/admin/parent-unlink-requests',
    itemsKey: 'requests',
    filterKeys: ['status'],
    filterDefaults: { status: 'pending' },
  })
  const pendingCount =
    typeof list.raw?.pendingCount === 'number' ? list.raw.pendingCount : null

  function decide(req: ParentUnlinkRequest, decision: 'approve' | 'decline') {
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
          await queryClient.invalidateQueries({
            queryKey: queryKeys.guardianRequests,
          })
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

  const columns: Column<ParentUnlinkRequest>[] = [
    {
      key: 'student',
      header: 'Student',
      cell: (r) => (
        <CellStack
          primary={
            <Link to={`/students/${r.studentId}`} className="hover:underline">
              {r.studentDisplayName ||
                (r.studentUsername
                  ? `@${r.studentUsername}`
                  : r.studentEmail || r.studentId)}
            </Link>
          }
          secondary={[
            r.studentUsername ? `@${r.studentUsername}` : null,
            r.studentEmail,
          ]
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
              <Link to={`/parents/${r.parentId}`} className="hover:underline">
                {r.parentUsername
                  ? `@${r.parentUsername}`
                  : r.parentEmail || '—'}
              </Link>
            ) : r.parentUsername ? (
              `@${r.parentUsername}`
            ) : (
              r.parentEmail || '—'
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
        title="Guardian requests"
        description={
          pendingCount
            ? `${pendingCount} student request${pendingCount === 1 ? '' : 's'} to remove a linked guardian waiting for review.`
            : 'Students asking to remove a linked parent or guardian.'
        }
      />

      <DataTable
        list={list}
        columns={columns}
        rowKey={(r) => r.id}
        itemLabel="requests"
        searchPlaceholder="Search student or guardian"
        emptyMessage={
          list.filters.status === 'pending'
            ? 'No pending requests. You are all caught up.'
            : 'No guardian removal requests yet.'
        }
        filters={
          <FilterSelect
            label="Status"
            value={list.filters.status}
            onChange={(v) => list.setFilter('status', v)}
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
            to: `/students/${r.studentId}`,
          },
          {
            label: 'View guardian',
            icon: <EyeIcon weight="bold" />,
            hidden: !r.parentId,
            to: `/parents/${r.parentId ?? ''}`,
          },
          {
            label: 'Decline request',
            icon: <XCircleIcon weight="bold" />,
            hidden: r.status !== 'pending' || !canDecide,
            onSelect: () => decide(r, 'decline'),
          },
          {
            label: 'Approve & unlink',
            icon: <CheckCircleIcon weight="bold" />,
            tone: 'danger',
            hidden: r.status !== 'pending' || !canDecide,
            onSelect: () => decide(r, 'approve'),
          },
        ]}
      />
      {confirmDialog}
    </>
  )
}
