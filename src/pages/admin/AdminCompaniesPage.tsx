import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { toast } from '../../components/ui/Toast'

type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'suspended'

type CompanyRow = {
  user_id: string
  company_name: string
  website: string | null
  verification_status: VerificationStatus
  email: string | null
  username: string
  user_status: string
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

export function AdminCompaniesPage() {
  const { can } = useAuth()
  const [companies, setCompanies] = useState<CompanyRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const canVerify = can('companies.verify')
  const canSuspendCompany = can('companies.suspend')

  const load = useCallback(async () => {
    try {
      const data = await api<{ companies: CompanyRow[] }>('/admin/companies')
      setCompanies(data.companies)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load companies.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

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
        setBusyId(company.user_id)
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
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Could not update company.'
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
        title="Companies"
        description="Approve or suspend company accounts before they can post projects."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-8 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {companies.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-ink-muted"
                >
                  No companies registered yet.
                </td>
              </tr>
            ) : (
              companies.map((c) => (
                <tr
                  key={c.user_id}
                  className="border-b border-line last:border-0"
                >
                  <td className="px-4 py-3 font-medium text-ink">
                    {c.company_name}
                    <p className="text-xs text-ink-muted">@{c.username}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {c.emailRedacted || !c.email ? '—' : c.email}
                  </td>
                  <td className="px-4 py-3">
                    <Chip tone={verificationTone(c.verification_status)}>
                      {c.verification_status}
                    </Chip>
                  </td>
                  <td className="px-4 py-3">
                    <Chip
                      tone={c.user_status === 'active' ? 'success' : 'danger'}
                    >
                      {c.user_status}
                    </Chip>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="tertiary"
                        className="!min-h-9 !px-3 !text-sm"
                        to={`/companies/${c.user_id}`}
                      >
                        View
                      </Button>
                      {c.verification_status === 'pending' && canVerify ? (
                        <>
                          <Button
                            type="button"
                            className="!min-h-9 !px-3 !text-sm"
                            disabled={busyId === c.user_id}
                            onClick={() =>
                              setVerification(c, 'approved', 'Approve')
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            className="!min-h-9 !px-3 !text-sm"
                            disabled={busyId === c.user_id}
                            onClick={() =>
                              setVerification(c, 'rejected', 'Reject')
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : c.verification_status === 'approved' &&
                        canSuspendCompany ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          disabled={busyId === c.user_id}
                          onClick={() =>
                            setVerification(c, 'suspended', 'Suspend')
                          }
                        >
                          Suspend
                        </Button>
                      ) : canVerify &&
                        c.verification_status !== 'pending' &&
                        c.verification_status !== 'approved' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          disabled={busyId === c.user_id}
                          onClick={() =>
                            setVerification(c, 'approved', 'Approve')
                          }
                        >
                          Approve
                        </Button>
                      ) : (
                        <span className="text-xs text-ink-muted">View only</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {confirmDialog}
    </AppShell>
  )
}
