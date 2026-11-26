import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Textarea } from '../../components/ui/Textarea'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

// ——— Types ———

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

type Plan = {
  code: string
  name: string
  audience: 'student' | 'company'
  description: string
  stripePriceId: string | null
  active: boolean
  interval: 'month' | 'year' | 'one_time'
  priceAmount: number
  currency: string
  features: string[]
  trialDays: number
  sortOrder: number
  createdAt: string
  updatedAt: string
}

type AdminTransaction = {
  id: string
  userId: string
  username: string
  email: string
  planCode: string
  type: string
  amount: number
  currency: string
  status: string
  description: string
  stripeInvoiceId: string | null
  createdAt: string
}

// ——— Helpers ———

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

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount / 100)
}

function intervalLabel(interval: string) {
  switch (interval) {
    case 'month':
      return '/mo'
    case 'year':
      return '/yr'
    case 'one_time':
      return 'one-time'
    default:
      return ''
  }
}

// ——— Entitlements table ———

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

// ——— Select field ———

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-semibold text-ink">{label}</label>
      <select
        className="block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-base text-ink"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

// ——— Plan form ———

const EMPTY_PLAN: Omit<Plan, 'createdAt' | 'updatedAt'> = {
  code: '',
  name: '',
  audience: 'student',
  description: '',
  stripePriceId: null,
  active: true,
  interval: 'month',
  priceAmount: 0,
  currency: 'GBP',
  features: [],
  trialDays: 0,
  sortOrder: 0,
}

function PlanForm({
  initial,
  isNew,
  onSaved,
  onCancel,
}: {
  initial: Omit<Plan, 'createdAt' | 'updatedAt'>
  isNew: boolean
  onSaved: () => void
  onCancel: () => void
}) {
  const [form, setForm] = useState(initial)
  const [featuresText, setFeaturesText] = useState(initial.features.join('\n'))
  const [saving, setSaving] = useState(false)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...form,
        stripePriceId: form.stripePriceId || '',
        features: featuresText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      }
      if (isNew) {
        await api('/admin/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        toast.success(`Plan "${form.name}" created.`)
      } else {
        const { code: _, ...rest } = payload
        await api(`/admin/plans/${form.code}`, {
          method: 'PUT',
          body: JSON.stringify(rest),
        })
        toast.success(`Plan "${form.name}" updated.`)
      }
      onSaved()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not save plan.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-4 max-w-2xl space-y-4 rounded-lg border border-line bg-surface p-5"
    >
      <h3 className="text-lg font-semibold text-ink">
        {isNew ? 'New plan' : `Edit: ${form.name}`}
      </h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Code"
          name="code"
          value={form.code}
          onChange={(e) => set('code', e.target.value)}
          disabled={!isNew}
          required
          helperText="Lowercase, underscores only. Cannot change after creation."
        />
        <Input
          label="Name"
          name="name"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Audience"
          value={form.audience}
          onChange={(v) => set('audience', v as 'student' | 'company')}
          options={[
            { value: 'student', label: 'Student' },
            { value: 'company', label: 'Company' },
          ]}
        />
        <SelectField
          label="Billing interval"
          value={form.interval}
          onChange={(v) => set('interval', v as 'month' | 'year' | 'one_time')}
          options={[
            { value: 'month', label: 'Monthly' },
            { value: 'year', label: 'Yearly' },
            { value: 'one_time', label: 'One-time' },
          ]}
        />
        <SelectField
          label="Currency"
          value={form.currency}
          onChange={(v) => set('currency', v)}
          options={[
            { value: 'GBP', label: 'GBP (£)' },
            { value: 'USD', label: 'USD ($)' },
            { value: 'EUR', label: 'EUR (€)' },
          ]}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Price (pence/cents)"
          name="priceAmount"
          type="number"
          value={String(form.priceAmount)}
          onChange={(e) => set('priceAmount', Number(e.target.value))}
          helperText="e.g. 499 = £4.99"
        />
        <Input
          label="Stripe Price ID"
          name="stripePriceId"
          value={form.stripePriceId ?? ''}
          onChange={(e) => set('stripePriceId', e.target.value)}
          placeholder="price_..."
          helperText="From your Stripe dashboard"
        />
      </div>

      <Textarea
        label="Description"
        name="description"
        value={form.description}
        onChange={(e) => set('description', e.target.value)}
        rows={2}
      />

      <Textarea
        label="Features (one per line)"
        name="features"
        value={featuresText}
        onChange={(e) => setFeaturesText(e.target.value)}
        rows={3}
        helperText="Each line becomes a bullet point shown to users."
      />

      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={form.active}
          onChange={(e) => set('active', e.target.checked)}
          className="size-4 rounded border-line"
        />
        Active (visible to users)
      </label>

      <div className="flex gap-3">
        <Button type="submit" loading={saving}>
          {isNew ? 'Create plan' : 'Save changes'}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

// ——— Plan table ———

function PlanTable({
  plans,
  onEdit,
  onDelete,
}: {
  plans: Plan[]
  onEdit: (p: Plan) => void
  onDelete: (code: string) => void
}) {
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <tr>
            <th className="px-4 py-3">Plan</th>
            <th className="px-4 py-3">Price</th>
            <th className="px-4 py-3">Stripe Price ID</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          {plans.map((p) => (
            <tr key={p.code} className="border-b border-line last:border-0">
              <td className="px-4 py-3">
                <p className="font-medium text-ink">{p.name}</p>
                <p className="text-xs text-ink-muted">{p.code}</p>
              </td>
              <td className="px-4 py-3 text-ink-muted">
                {p.priceAmount > 0
                  ? `${formatPrice(p.priceAmount, p.currency)} ${intervalLabel(p.interval)}`
                  : 'Free'}
              </td>
              <td className="px-4 py-3">
                {p.stripePriceId ? (
                  <code className="rounded bg-paper px-1.5 py-0.5 text-xs text-ink-muted">
                    {p.stripePriceId}
                  </code>
                ) : (
                  <span className="text-xs text-danger">Not set</span>
                )}
              </td>
              <td className="px-4 py-3">
                <Chip tone={p.active ? 'success' : 'neutral'}>
                  {p.active ? 'Active' : 'Inactive'}
                </Chip>
              </td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="text-xs font-semibold text-brand hover:underline"
                    onClick={() => onEdit(p)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="text-xs font-semibold text-danger hover:underline"
                    onClick={() => onDelete(p.code)}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ——— Main page ———

export function AdminSubscriptionsPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [studentRows, setStudentRows] = useState<Entitlement[]>([])
  const [companyRows, setCompanyRows] = useState<Entitlement[]>([])
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [stripeConfigured, setStripeConfigured] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'plans' | 'student' | 'company' | 'transactions'>('plans')
  const [editing, setEditing] = useState<Omit<
    Plan,
    'createdAt' | 'updatedAt'
  > | null>(null)
  const [isNewPlan, setIsNewPlan] = useState(false)

  const load = useCallback(async () => {
    try {
      const [plansRes, student, company, txRes] = await Promise.all([
        api<{ plans: Plan[] }>('/admin/plans'),
        api<{ entitlements: Entitlement[]; stripeConfigured: boolean }>(
          '/admin/billing/entitlements?flow=student',
        ),
        api<{ entitlements: Entitlement[]; stripeConfigured: boolean }>(
          '/admin/billing/entitlements?flow=company',
        ),
        api<{ transactions: AdminTransaction[] }>('/admin/billing/transactions'),
      ])
      setPlans(plansRes.plans)
      setStudentRows(student.entitlements)
      setCompanyRows(company.entitlements)
      setTransactions(txRes.transactions)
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

  function startCreate() {
    setEditing({ ...EMPTY_PLAN })
    setIsNewPlan(true)
  }

  function startEdit(plan: Plan) {
    setEditing({
      code: plan.code,
      name: plan.name,
      audience: plan.audience,
      description: plan.description,
      stripePriceId: plan.stripePriceId,
      active: plan.active,
      interval: plan.interval,
      priceAmount: plan.priceAmount,
      currency: plan.currency,
      features: plan.features,
      trialDays: plan.trialDays,
      sortOrder: plan.sortOrder,
    })
    setIsNewPlan(false)
  }

  async function deletePlan(code: string) {
    if (!confirm(`Delete plan "${code}"? This cannot be undone.`)) return
    try {
      await api(`/admin/plans/${code}`, { method: 'DELETE' })
      toast.success('Plan deleted.')
      void load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not delete plan.',
      )
    }
  }

  const studentPlans = plans.filter((p) => p.audience === 'student')
  const companyPlans = plans.filter((p) => p.audience === 'company')

  return (
    <AppShell>
      <PageHeader
        title="Subscriptions"
        description="Manage subscription plans and view entitlements from Stripe."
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
          ? 'Stripe is configured. Entitlement updates arrive via webhooks.'
          : 'Stripe is not configured yet — set STRIPE_SECRET_KEY on the backend.'}
      </p>

      {/* Tab bar */}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          type="button"
          variant={tab === 'plans' ? 'primary' : 'secondary'}
          onClick={() => setTab('plans')}
        >
          Plans ({plans.length})
        </Button>
        <Button
          type="button"
          variant={tab === 'student' ? 'primary' : 'secondary'}
          onClick={() => setTab('student')}
        >
          Student subs ({studentRows.length})
        </Button>
        <Button
          type="button"
          variant={tab === 'company' ? 'primary' : 'secondary'}
          onClick={() => setTab('company')}
        >
          Company subs ({companyRows.length})
        </Button>
        <Button
          type="button"
          variant={tab === 'transactions' ? 'primary' : 'secondary'}
          onClick={() => setTab('transactions')}
        >
          Transactions ({transactions.length})
        </Button>
      </div>

      {/* Plans tab */}
      {tab === 'plans' ? (
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">
              Subscription plans
            </h2>
            <Button type="button" onClick={startCreate}>
              + New plan
            </Button>
          </div>

          {editing ? (
            <PlanForm
              initial={editing}
              isNew={isNewPlan}
              onSaved={() => {
                setEditing(null)
                void load()
              }}
              onCancel={() => setEditing(null)}
            />
          ) : null}

          {studentPlans.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                Student plans
              </h3>
              <PlanTable
                plans={studentPlans}
                onEdit={startEdit}
                onDelete={deletePlan}
              />
            </>
          ) : null}

          {companyPlans.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                Company plans
              </h3>
              <PlanTable
                plans={companyPlans}
                onEdit={startEdit}
                onDelete={deletePlan}
              />
            </>
          ) : null}

          {plans.length === 0 && !editing ? (
            <p className="mt-4 rounded-lg border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-ink-muted">
              No plans yet. Create your first subscription plan above.
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Student entitlements tab */}
      {tab === 'student' ? (
        <section className="mt-6">
          <h2 className="text-lg font-semibold text-ink">Student premium</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Unlocks paid career resources. Under-18s need parent approval before
            checkout.
          </p>
          <EntitlementTable
            rows={studentRows}
            empty="No student subscription records yet."
          />
        </section>
      ) : null}

      {/* Company entitlements tab */}
      {tab === 'company' ? (
        <section className="mt-6">
          <h2 className="text-lg font-semibold text-ink">
            Company posting plans
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Company subscription entitlements for project posting and talent
            access.
          </p>
          <EntitlementTable
            rows={companyRows}
            empty="No company subscription records yet."
          />
        </section>
      ) : null}

      {/* Transactions tab */}
      {tab === 'transactions' ? (
        <section className="mt-6">
          <h2 className="text-lg font-semibold text-ink">Payment transactions</h2>
          <p className="mt-1 text-sm text-ink-muted">
            All payments logged from Stripe webhook events.
          </p>
          {transactions.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-ink-muted">
              No transactions recorded yet. They appear after Stripe processes a payment.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-line last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 text-ink-muted">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">@{tx.username}</p>
                        <p className="break-all text-xs text-ink-muted">{tx.email}</p>
                      </td>
                      <td className="px-4 py-3 capitalize text-ink-muted">
                        {planLabel(tx.planCode)}
                      </td>
                      <td className="px-4 py-3 text-ink">
                        {tx.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink">
                        {formatPrice(tx.amount, tx.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <Chip
                          tone={
                            tx.status === 'succeeded'
                              ? 'success'
                              : tx.status === 'failed'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {tx.status}
                        </Chip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </AppShell>
  )
}
