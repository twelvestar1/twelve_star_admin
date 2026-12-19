import { Link } from 'react-router-dom'
import {
  CheckCircleIcon,
  EyeIcon,
  GlobeIcon,
  ProhibitIcon,
  XCircleIcon,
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
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { usePaginatedList } from '../../lib/usePaginatedList'

type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'suspended'

type CompanyRow = {
  user_id: string
  company_name: string
  website: string | null
  verification_status: VerificationStatus
  email: string | null
  username: string
  user_status: string
  project_count?: number
  created_at: string
  emailRedacted?: boolean
}

function verificationTone(status: VerificationStatus) {
  switch (status) {
    case 'approved':
      return 'success' as const
    case 'pending':
      return 'waiting' as const
    default:
      return 'danger' as const
  }
}

function websiteHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

export function AdminCompaniesPage() {
  const { can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canVerify = can('companies.verify')
  const canSuspendCompany = can('companies.suspend')

  const companies = usePaginatedList<CompanyRow>({
    queryKey: ['admin', 'companies'],
    endpoint: '/admin/companies',
    itemsKey: 'companies',
    filterKeys: ['verification'],
  })

  function setVerification(
    company: CompanyRow,
    verificationStatus: VerificationStatus,
    label: string,
  ) {
    ask({
      title: `${label} ${company.company_name}?`,
      description:
        verificationStatus === 'approved'
          ? 'They will be able to post projects once approved. Add an optional note for the audit log.'
          : verificationStatus === 'rejected'
            ? 'Their company registration will be marked rejected.'
            : verificationStatus === 'suspended'
              ? 'They will not be able to post or manage projects until restored.'
              : 'Verification will return to pending.',
      confirmLabel: label,
      tone:
        verificationStatus === 'approved' || verificationStatus === 'pending'
          ? 'primary'
          : 'danger',
      reason: {
        label: 'Reason',
        placeholder: `Why are you marking this company as ${verificationStatus}?`,
        helperText: 'Stored in the audit log for other staff.',
        required:
          verificationStatus === 'rejected' ||
          verificationStatus === 'suspended',
      },
      onConfirm: async (reason) => {
        try {
          await api(`/admin/companies/${company.user_id}/verification`, {
            method: 'PATCH',
            body: JSON.stringify({
              verificationStatus,
              reason: reason || undefined,
            }),
          })
          toast.success({
            title: 'Company updated',
            message: `${company.company_name} marked as ${verificationStatus}.`,
          })
          await companies.refresh()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not update company.',
          )
        }
      },
    })
  }

  const columns: Column<CompanyRow>[] = [
    {
      key: 'company',
      header: 'Company',
      cell: (c) => (
        <CellStack
          primary={
            <Link to={`/companies/${c.user_id}`} className="hover:underline">
              {c.company_name}
            </Link>
          }
          secondary={`@${c.username}`}
        />
      ),
    },
    {
      key: 'email',
      header: 'Contact email',
      cell: (c) =>
        c.emailRedacted || !c.email ? (
          <span className="text-ink-subtle">Hidden</span>
        ) : (
          <a href={`mailto:${c.email}`} className="break-all text-brand hover:underline">
            {c.email}
          </a>
        ),
    },
    {
      key: 'website',
      header: 'Website',
      hideBelow: 'lg',
      cell: (c) =>
        c.website ? (
          <a
            href={websiteHref(c.website)}
            target="_blank"
            rel="noreferrer"
            className="break-all text-brand hover:underline"
          >
            {c.website.replace(/^https?:\/\//i, '')}
          </a>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'verification',
      header: 'Verification',
      cell: (c) => (
        <Chip tone={verificationTone(c.verification_status)}>
          {c.verification_status}
        </Chip>
      ),
    },
    {
      key: 'account',
      header: 'Account',
      cell: (c) => (
        <Chip tone={c.user_status === 'active' ? 'success' : 'danger'}>
          {c.user_status}
        </Chip>
      ),
    },
    {
      key: 'projects',
      header: 'Projects',
      hideBelow: 'md',
      className: 'text-right',
      cell: (c) => (
        <span className="text-ink-muted">{c.project_count ?? '—'}</span>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'whitespace-nowrap',
      hideBelow: 'md',
      cell: (c) => <span className="text-ink-muted">{formatDate(c.created_at)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="Companies"
        description="Approve or suspend company accounts before they can post projects."
      />

      <DataTable
        list={companies}
        columns={columns}
        rowKey={(c) => c.user_id}
        itemLabel="companies"
        searchPlaceholder="Search company, username or email"
        emptyMessage="No companies registered yet."
        filters={
          <FilterSelect
            label="Verification"
            value={companies.filters.verification}
            onChange={(v) => companies.setFilter('verification', v)}
            options={[
              { value: '', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'suspended', label: 'Suspended' },
            ]}
          />
        }
        actions={(c) => {
          const status = c.verification_status
          return [
            {
              label: 'View company',
              icon: <EyeIcon weight="bold" />,
              to: `/companies/${c.user_id}`,
            },
            {
              label: 'Open website',
              icon: <GlobeIcon weight="bold" />,
              href: c.website ? websiteHref(c.website) : undefined,
              hidden: !c.website,
            },
            {
              label: 'Approve',
              icon: <CheckCircleIcon weight="bold" />,
              hidden: !canVerify || status === 'approved',
              onSelect: () => setVerification(c, 'approved', 'Approve'),
            },
            {
              label: 'Reject',
              icon: <XCircleIcon weight="bold" />,
              tone: 'danger',
              hidden: !canVerify || status !== 'pending',
              onSelect: () => setVerification(c, 'rejected', 'Reject'),
            },
            {
              label: 'Suspend',
              icon: <ProhibitIcon weight="bold" />,
              tone: 'danger',
              hidden: !canSuspendCompany || status !== 'approved',
              onSelect: () => setVerification(c, 'suspended', 'Suspend'),
            },
          ]
        }}
      />
      {confirmDialog}
    </>
  )
}
