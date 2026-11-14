import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { ApiError, api } from '../../lib/api'

type Entitlement = {
  id: string
  userId: string
  username: string
  email: string
  role: string
  planCode: string
  status: string
  stripeSubscriptionId: string | null
  currentPeriodEnd: string | null
  updatedAt: string
}

function statusTone(status: string) {
  switch (status) {
    case 'active':
      return 'success' as const
    case 'past_due':
    case 'incomplete':
      return 'waiting' as const
    case 'canceled':
    case 'unpaid':
      return 'danger' as const
    default:
      return 'neutral' as const
  }
}

function planLabel(code: string) {
  return code.replace(/_/g, ' ')
}

function EntitlementTable({
  rows,
  empty,
}: {
  rows: Entitlement[]
  empty: string
}) {
  if (rows.length === 0) {
    return (
      <p className="mt-4 rounded-lg border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-ink-muted">
        {empty}
      </p>
    )
  }
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <tr>
            <th className="px-4 py-3">Account</th>
            <th className="px-4 py-3">Plan</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Period end</th>
            <th className="px-4 py-3">Updated</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className="border-b border-line last:border-0">
              <td className="px-4 py-3">
                <p className="font-medium text-ink">@{e.username}</p>
                <p className="break-all text-xs text-ink-muted">{e.email}</p>
              </td>
              <td className="px-4 py-3 capitalize text-ink-muted">
                {planLabel(e.planCode)}
              </td>
              <td className="px-4 py-3">
                <Chip tone={statusTone(e.status)}>{e.status}</Chip>
              </td>
              <td className="px-4 py-3 text-ink-muted">
                {e.currentPeriodEnd
                  ? new Date(e.currentPeriodEnd).toLocaleDateString()
                  : '—'}
              </td>
              <td className="px-4 py-3 text-ink-muted">
                {new Date(e.updatedAt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AdminSubscriptionsPage() {
  const [studentRows, setStudentRows] = useState<Entitlement[]>([])
  const [companyRows, setCompanyRows] = useState<Entitlement[]>([])
  const [stripeConfigured, setStripeConfigured] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'student' | 'company'>('student')

  const load = useCallback(async () => {
    try {
      const [student, company] = await Promise.all([
        api<{ entitlements: Entitlement[]; stripeConfigured: boolean }>(
          '/admin/billing/entitlements?flow=student',
        ),
        api<{ entitlements: Entitlement[]; stripeConfigured: boolean }>(
          '/admin/billing/entitlements?flow=company',
        ),
      ])
      setStudentRows(student.entitlements)
      setCompanyRows(company.entitlements)
      setStripeConfigured(student.stripeConfigured || company.stripeConfigured)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load subscriptions.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <AppShell>
      <PageHeader
        title="Subscriptions"
        description="Student premium and company posting entitlements from Stripe webhooks."
        actions={
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <p className="mt-4 text-sm text-ink-muted">
        {stripeConfigured
          ? 'Stripe is configured on the API. Status updates arrive via webhooks.'
          : 'Stripe is not configured yet — entitlements stay empty until keys and price IDs are set.'}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          type="button"
          variant={tab === 'student' ? 'primary' : 'secondary'}
          onClick={() => setTab('student')}
        >
          Student flow ({studentRows.length})
        </Button>
        <Button
          type="button"
          variant={tab === 'company' ? 'primary' : 'secondary'}
          onClick={() => setTab('company')}
        >
          Company flow ({companyRows.length})
        </Button>
      </div>

      {tab === 'student' ? (
        <section className="mt-6">
          <h2 className="text-lg font-semibold text-ink">
            Student premium
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Unlocks paid career resources. Under-18s need parent approval before
            checkout.
          </p>
          <EntitlementTable
            rows={studentRows}
            empty="No student subscription records yet."
          />
        </section>
      ) : (
        <section className="mt-6">
          <h2 className="text-lg font-semibold text-ink">
            Company posting plans
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Company fee / posting entitlements once Stripe plans are live.
          </p>
          <EntitlementTable
            rows={companyRows}
            empty="No company subscription records yet."
          />
        </section>
      )}
    </AppShell>
  )
}
