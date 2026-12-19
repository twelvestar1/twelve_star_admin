import { Link } from 'react-router-dom'
import {
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
  EnvelopeSimpleIcon,
  PhoneOutgoingIcon,
  UserCircleIcon,
} from '@phosphor-icons/react'
import { Chip } from '../../components/ui/Chip'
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
import { usePaginatedList } from '../../lib/usePaginatedList'

type Lead = {
  id: string
  kind: string
  email: string
  fullName: string | null
  username: string | null
  userId: string | null
  message: string | null
  resourceTitle: string | null
  status: string
  staffNotes: string | null
  createdAt: string
  updatedAt?: string | null
}

function kindLabel(kind: string) {
  switch (kind) {
    case 'coaching':
      return '1:1 coaching'
    case 'mentorship':
      return 'Mentorship'
    case 'paid_info':
      return 'Paid info'
    default:
      return kind
  }
}

function statusChip(status: string) {
  if (status === 'pending') return <Chip tone="waiting">Pending</Chip>
  if (status === 'contacted') return <Chip tone="active">Contacted</Chip>
  return <Chip tone="success">Closed</Chip>
}

export function AdminLeadsPage() {
  const leads = usePaginatedList<Lead>({
    queryKey: ['admin', 'interest-requests'],
    endpoint: '/admin/interest-requests',
    itemsKey: 'requests',
    filterKeys: ['kind', 'status'],
    filterDefaults: { status: 'pending' },
  })

  async function mark(lead: Lead, next: 'contacted' | 'closed' | 'pending') {
    try {
      await api(`/admin/interest-requests/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      })
      toast.success(`Marked as ${next}.`)
      await leads.refresh()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not update lead.',
      )
    }
  }

  const columns: Column<Lead>[] = [
    {
      key: 'person',
      header: 'Requester',
      cell: (lead) => (
        <CellStack
          primary={
            <>
              {lead.fullName ?? 'Unknown'}
              {lead.username ? (
                lead.userId ? (
                  <Link
                    to={`/users/${lead.userId}`}
                    className="ml-1 font-normal text-ink-muted hover:underline"
                  >
                    @{lead.username}
                  </Link>
                ) : (
                  <span className="ml-1 font-normal text-ink-muted">
                    @{lead.username}
                  </span>
                )
              ) : null}
            </>
          }
          secondary={
            <a
              href={`mailto:${lead.email}`}
              className="font-medium text-brand hover:underline"
            >
              {lead.email}
            </a>
          }
        />
      ),
    },
    {
      key: 'kind',
      header: 'Type',
      cell: (lead) => <Chip tone="neutral">{kindLabel(lead.kind)}</Chip>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (lead) => statusChip(lead.status),
    },
    {
      key: 'resource',
      header: 'Resource',
      hideBelow: 'md',
      cell: (lead) =>
        lead.resourceTitle ? (
          <span className="text-ink-muted">{lead.resourceTitle}</span>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'message',
      header: 'Message',
      cell: (lead) => <ExpandableText text={lead.message} />,
    },
    {
      key: 'notes',
      header: 'Staff notes',
      hideBelow: 'lg',
      cell: (lead) => <ExpandableText text={lead.staffNotes} />,
    },
    {
      key: 'received',
      header: 'Received',
      className: 'whitespace-nowrap',
      cell: (lead) => (
        <span className="text-ink-muted">{formatDate(lead.createdAt, true)}</span>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Coaching & leads"
        description="One-on-one coaching and mentorship requests. Follow up by email outside the platform — there is no in-app scheduling."
      />

      <DataTable
        list={leads}
        columns={columns}
        rowKey={(lead) => lead.id}
        itemLabel="leads"
        searchPlaceholder="Search name, email or message"
        emptyMessage="No leads yet."
        filters={
          <>
            <FilterSelect
              label="Type"
              value={leads.filters.kind}
              onChange={(v) => leads.setFilter('kind', v)}
              options={[
                { value: '', label: 'All types' },
                { value: 'coaching', label: '1:1 coaching' },
                { value: 'mentorship', label: 'Mentorship' },
                { value: 'paid_info', label: 'Paid info' },
              ]}
            />
            <FilterSelect
              label="Status"
              value={leads.filters.status}
              onChange={(v) => leads.setFilter('status', v)}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'contacted', label: 'Contacted' },
                { value: 'closed', label: 'Closed' },
              ]}
            />
          </>
        }
        actions={(lead) => [
          {
            label: 'Email requester',
            icon: <EnvelopeSimpleIcon weight="bold" />,
            href: `mailto:${lead.email}`,
          },
          {
            label: 'View profile',
            icon: <UserCircleIcon weight="bold" />,
            to: lead.userId ? `/users/${lead.userId}` : undefined,
            hidden: !lead.userId,
          },
          {
            label: 'Mark contacted',
            icon: <PhoneOutgoingIcon weight="bold" />,
            hidden: lead.status !== 'pending',
            onSelect: () => void mark(lead, 'contacted'),
          },
          {
            label: 'Close lead',
            icon: <CheckCircleIcon weight="bold" />,
            hidden: lead.status === 'closed',
            onSelect: () => void mark(lead, 'closed'),
          },
          {
            label: 'Reopen',
            icon: <ArrowCounterClockwiseIcon weight="bold" />,
            hidden: lead.status !== 'closed',
            onSelect: () => void mark(lead, 'pending'),
          },
        ]}
      />
    </>
  )
}
