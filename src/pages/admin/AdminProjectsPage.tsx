import { Link } from 'react-router-dom'
import {
  BuildingsIcon,
  EyeSlashIcon,
  RocketLaunchIcon,
  TrashIcon,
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
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import { usePaginatedList } from '../../lib/usePaginatedList'

type ProjectRow = {
  id: string
  title: string
  field: string
  status: string
  isPaid: boolean
  currency: string | null
  deadline: string | null
  companyId: string
  companyName: string
  companyUsername: string
  createdAt?: string
  updatedAt: string
}

function statusTone(status: string) {
  switch (status) {
    case 'published':
      return 'success' as const
    case 'draft':
    case 'pending_review':
      return 'waiting' as const
    case 'hidden':
    case 'removed':
      return 'danger' as const
    default:
      return 'neutral' as const
  }
}

export function AdminProjectsPage() {
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const projects = usePaginatedList<ProjectRow>({
    queryKey: ['admin', 'projects'],
    endpoint: '/admin/projects',
    itemsKey: 'projects',
    filterKeys: ['status'],
  })

  function setStatus(project: ProjectRow, status: string, label: string) {
    ask({
      title: `${label} “${project.title}”?`,
      description: `Company: ${project.companyName}. Status will become ${status}.`,
      confirmLabel: label,
      tone: status === 'published' ? 'primary' : 'danger',
      reason: {
        label: 'Reason',
        placeholder: 'Optional note for the audit log',
      },
      onConfirm: async (reason) => {
        try {
          await api(`/admin/projects/${project.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status, reason: reason || undefined }),
          })
          toast.success(`Project marked as ${status}.`)
          await projects.refresh()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not update project.',
          )
        }
      },
    })
  }

  const columns: Column<ProjectRow>[] = [
    {
      key: 'project',
      header: 'Project',
      cell: (p) => <CellStack primary={p.title} secondary={p.field} />,
    },
    {
      key: 'company',
      header: 'Company',
      cell: (p) => (
        <CellStack
          primary={
            <Link
              to={`/companies/${p.companyId}`}
              className="text-brand hover:underline"
            >
              {p.companyName}
            </Link>
          }
          secondary={`@${p.companyUsername}`}
        />
      ),
    },
    {
      key: 'pay',
      header: 'Pay',
      cell: (p) => (
        <span className="text-ink-muted">
          {p.isPaid ? `Paid (${p.currency ?? 'USD'})` : 'Unpaid'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (p) => <Chip tone={statusTone(p.status)}>{p.status.replace(/_/g, ' ')}</Chip>,
    },
    {
      key: 'deadline',
      header: 'Deadline',
      className: 'whitespace-nowrap',
      hideBelow: 'md',
      cell: (p) => <span className="text-ink-muted">{formatDate(p.deadline)}</span>,
    },
    {
      key: 'updated',
      header: 'Updated',
      className: 'whitespace-nowrap',
      hideBelow: 'lg',
      cell: (p) => (
        <span className="text-ink-muted">{formatDate(p.updatedAt, true)}</span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Projects"
        description="Review and manage all company projects across the platform."
      />

      <DataTable
        list={projects}
        columns={columns}
        rowKey={(p) => p.id}
        itemLabel="projects"
        searchPlaceholder="Search title, company or field"
        emptyMessage="No projects yet."
        filters={
          <FilterSelect
            label="Status"
            value={projects.filters.status}
            onChange={(v) => projects.setFilter('status', v)}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'published', label: 'Published' },
              { value: 'draft', label: 'Draft' },
              { value: 'pending_review', label: 'Pending review' },
              { value: 'hidden', label: 'Hidden' },
              { value: 'removed', label: 'Removed' },
            ]}
          />
        }
        actions={(p) => [
          {
            label: 'View company',
            icon: <BuildingsIcon weight="bold" />,
            to: `/companies/${p.companyId}`,
          },
          {
            label: 'Publish',
            icon: <RocketLaunchIcon weight="bold" />,
            hidden: p.status === 'published',
            onSelect: () => setStatus(p, 'published', 'Publish'),
          },
          {
            label: 'Hide',
            icon: <EyeSlashIcon weight="bold" />,
            tone: 'danger',
            hidden: p.status !== 'published',
            onSelect: () => setStatus(p, 'hidden', 'Hide'),
          },
          {
            label: 'Remove',
            icon: <TrashIcon weight="bold" />,
            tone: 'danger',
            hidden: p.status === 'removed',
            onSelect: () => setStatus(p, 'removed', 'Remove'),
          },
        ]}
      />
      {confirmDialog}
    </>
  )
}
