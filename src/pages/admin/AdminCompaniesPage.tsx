import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { DUMMY_ADMIN_COMPANIES } from '../../data/dummy'
import { USE_DUMMY_DATA } from '../../lib/config'

function verificationTone(
  status: (typeof DUMMY_ADMIN_COMPANIES)[number]['verificationStatus'],
) {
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
  const companies = USE_DUMMY_DATA ? DUMMY_ADMIN_COMPANIES : []

  return (
    <AppShell>
      <PageHeader
        title="Companies"
        description="Approve or suspend company accounts before they can post projects."
      />

      <div className="mt-8 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-medium text-ink">
                  {c.companyName}
                </td>
                <td className="px-4 py-3 text-ink-muted">{c.email}</td>
                <td className="px-4 py-3">
                  <Chip tone={verificationTone(c.verificationStatus)}>
                    {c.verificationStatus}
                  </Chip>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {c.verificationStatus === 'pending' ? (
                      <>
                        <Button type="button" className="!min-h-9 !px-3 !text-sm">
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                        >
                          Reject
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        className="!min-h-9 !px-3 !text-sm"
                      >
                        Suspend
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  )
}
