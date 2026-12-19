import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  CopyIcon,
  EyeIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { Button } from '../../components/ui/Button'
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
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { SlideOver } from '../../components/ui/SlideOver'
import { Switch } from '../../components/ui/Switch'
import { Tabs, useUrlTab } from '../../components/ui/Tabs'
import { Textarea } from '../../components/ui/Textarea'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import { usePaginatedList } from '../../lib/usePaginatedList'
import { accountPath } from './accountShared'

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
  activeSubscribers?: number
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
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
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

const ENTITLEMENT_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'trialing', label: 'Trialing' },
  { value: 'past_due', label: 'Past due' },
  { value: 'incomplete', label: 'Incomplete' },
  { value: 'canceled', label: 'Canceled' },
  { value: 'unpaid', label: 'Unpaid' },
]

const entitlementColumns: Column<Entitlement>[] = [
  {
    key: 'account',
    header: 'Account',
    cell: (e) => (
      <CellStack
        primary={
          <Link to={accountPath(e.role, e.userId)} className="hover:underline">
            @{e.username}
          </Link>
        }
        secondary={e.email}
      />
    ),
  },
  {
    key: 'plan',
    header: 'Plan',
    cell: (e) => (
      <span className="capitalize text-ink-muted">{planLabel(e.planCode)}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (e) => <Chip tone={statusTone(e.status)}>{e.status.replace(/_/g, ' ')}</Chip>,
  },
  {
    key: 'period',
    header: 'Period end',
    className: 'whitespace-nowrap',
    cell: (e) => <span className="text-ink-muted">{formatDate(e.currentPeriodEnd)}</span>,
  },
  {
    key: 'stripe',
    header: 'Stripe subscription',
    hideBelow: 'lg',
    cell: (e) =>
      e.stripeSubscriptionId ? (
        <code className="rounded bg-paper px-1.5 py-0.5 text-xs text-ink-muted">
          {e.stripeSubscriptionId}
        </code>
      ) : (
        <span className="text-ink-subtle">—</span>
      ),
  },
  {
    key: 'updated',
    header: 'Updated',
    className: 'whitespace-nowrap',
    hideBelow: 'md',
    cell: (e) => <span className="text-ink-muted">{formatDate(e.updatedAt, true)}</span>,
  },
]

function EntitlementsTab({ flow }: { flow: 'student' | 'company' }) {
  const list = usePaginatedList<Entitlement>({
    queryKey: ['admin', 'entitlements', flow],
    endpoint: '/admin/billing/entitlements',
    itemsKey: 'entitlements',
    fixedParams: { flow },
    filterKeys: ['status'],
  })
  return (
    <>
      <StripeNote configured={list.raw?.stripeConfigured as boolean | undefined} />
      <DataTable
        list={list}
        columns={entitlementColumns}
        rowKey={(e) => e.id}
        itemLabel="subscriptions"
        searchPlaceholder="Search account, email or plan"
        emptyMessage={
          flow === 'student'
            ? 'No student subscription records yet.'
            : 'No company subscription records yet.'
        }
        filters={
          <FilterSelect
            label="Status"
            value={list.filters.status}
            onChange={(v) => list.setFilter('status', v)}
            options={ENTITLEMENT_STATUS_OPTIONS}
          />
        }
        actions={(e) => [
          {
            label: 'View account',
            icon: <EyeIcon weight="bold" />,
            to: accountPath(e.role, e.userId),
          },
          {
            label: 'Copy Stripe ID',
            icon: <CopyIcon weight="bold" />,
            hidden: !e.stripeSubscriptionId,
            onSelect: () =>
              void navigator.clipboard
                .writeText(e.stripeSubscriptionId ?? '')
                .then(() => toast.success('Stripe subscription ID copied.')),
          },
        ]}
      />
    </>
  )
}

function StripeNote({ configured }: { configured: boolean | undefined }) {
  if (configured == null) return null
  return (
    <p className="mt-4 text-sm text-ink-muted">
      {configured
        ? 'Stripe is configured. Entitlement updates arrive via webhooks.'
        : 'Stripe is not configured yet — set STRIPE_SECRET_KEY on the backend.'}
    </p>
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
  currency: 'USD',
  features: [],
  trialDays: 0,
  sortOrder: 0,
}

function PlanFormDrawer({
  initial,
  isNew,
  onSaved,
  onClose,
}: {
  initial: Omit<Plan, 'createdAt' | 'updatedAt'>
  isNew: boolean
  onSaved: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [audience, setAudience] = useState<'student' | 'company'>(
    initial.audience,
  )
  const [useExistingPrice, setUseExistingPrice] = useState(false)
  const [dollars, setDollars] = useState(
    isNew ? '' : (initial.priceAmount / 100).toFixed(2),
  )
  const [interval, setInterval] = useState<'month' | 'year' | 'one_time'>(
    initial.interval,
  )
  const [stripePriceId, setStripePriceId] = useState(
    initial.stripePriceId ?? '',
  )
  const [description, setDescription] = useState(initial.description)
  const [featuresText, setFeaturesText] = useState(initial.features.join('\n'))
  const [active, setActive] = useState(initial.active)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error('Plan name is required.')
      return
    }

    if (useExistingPrice) {
      if (!stripePriceId.trim()) {
        toast.error('Stripe Price ID is required.')
        return
      }
    } else {
      const parsed = Number(dollars)
      if (dollars.trim() === '' || Number.isNaN(parsed) || parsed < 0) {
        toast.error('Enter a valid price in USD (0 or greater).')
        return
      }
    }

    setSaving(true)
    try {
      const features = featuresText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)

      const payload = {
        name: trimmedName,
        audience,
        description: description.trim(),
        active,
        features,
        ...(useExistingPrice
          ? { stripePriceId: stripePriceId.trim() }
          : {
              priceAmount: Math.round(Number(dollars) * 100),
              interval,
            }),
      }

      if (isNew) {
        await api('/admin/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        toast.success(`Plan "${trimmedName}" created.`)
      } else {
        await api(`/admin/plans/${initial.code}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        toast.success(`Plan "${trimmedName}" updated.`)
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
    <SlideOver
      open
      onClose={onClose}
      size="lg"
      eyebrow={isNew ? 'Subscription plan' : 'Edit subscription plan'}
      title={isNew ? 'New plan' : name || initial.name}
      description={
        !isNew ? (
          <span className="inline-flex items-center gap-1.5">
            <span>Code:</span>
            <code className="rounded bg-paper px-1.5 py-0.5 text-xs font-medium text-ink">
              {initial.code}
            </code>
          </span>
        ) : (
          'Set the plan details, pricing, and features shown to users.'
        )
      }
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="admin-plan-form" loading={saving}>
            {isNew ? 'Create plan' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="admin-plan-form" onSubmit={onSubmit} className="space-y-5">
        <Input
          label="Name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Student Pro"
          required
        />

        <SelectField
          label="Audience"
          value={audience}
          onChange={(v) => setAudience(v as 'student' | 'company')}
          options={[
            { value: 'student', label: 'Student' },
            { value: 'company', label: 'Company' },
          ]}
        />

        <div className="space-y-4 rounded-lg border border-line bg-paper/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">Pricing</p>
            <button
              type="button"
              className="text-xs font-semibold text-brand hover:underline"
              onClick={() => setUseExistingPrice((v) => !v)}
            >
              {useExistingPrice
                ? 'Set price in USD instead'
                : 'Link existing Stripe Price ID instead'}
            </button>
          </div>

          {useExistingPrice ? (
            <Input
              label="Stripe Price ID"
              name="stripePriceId"
              value={stripePriceId}
              onChange={(e) => setStripePriceId(e.target.value)}
              placeholder="price_..."
              required
              helperText="Price, currency, and billing cycle sync automatically from Stripe."
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Price (USD)"
                  name="priceUsd"
                  type="number"
                  step="0.01"
                  min="0"
                  value={dollars}
                  onChange={(e) => setDollars(e.target.value)}
                  placeholder="9.99"
                  required
                />
                <SelectField
                  label="Billing cycle"
                  value={interval}
                  onChange={(v) =>
                    setInterval(v as 'month' | 'year' | 'one_time')
                  }
                  options={[
                    { value: 'month', label: 'Monthly' },
                    { value: 'year', label: 'Yearly' },
                    { value: 'one_time', label: 'One-time' },
                  ]}
                />
              </div>
              <p className="text-xs text-ink-muted">
                Stripe product &amp; price are created automatically in USD when
                you save.
              </p>
            </>
          )}
        </div>

        <Textarea
          label="Description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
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

        <Switch
          checked={active}
          onChange={setActive}
          label="Active (visible to users)"
        />
      </form>
    </SlideOver>
  )
}

// ——— Plan table ———

const planColumns: Column<Plan>[] = [
  {
    key: 'plan',
    header: 'Plan',
    className: 'min-w-[14rem]',
    cell: (p) => (
      <div className="min-w-0">
        <p className="font-medium text-ink">{p.name}</p>
        <p className="text-xs text-ink-muted">{p.code}</p>
        {p.description ? (
          <ExpandableText text={p.description} className="mt-1 text-xs" />
        ) : null}
      </div>
    ),
  },
  {
    key: 'audience',
    header: 'Audience',
    cell: (p) => <span className="capitalize text-ink-muted">{p.audience}</span>,
  },
  {
    key: 'price',
    header: 'Price',
    className: 'whitespace-nowrap',
    cell: (p) => (
      <span className="text-ink-muted">
        {p.priceAmount > 0
          ? `${formatPrice(p.priceAmount, p.currency)} ${intervalLabel(p.interval)}`
          : 'Free'}
        {p.trialDays > 0 ? (
          <span className="block text-xs">{p.trialDays}-day trial</span>
        ) : null}
      </span>
    ),
  },
  {
    key: 'features',
    header: 'Features',
    hideBelow: 'xl',
    cell: (p) =>
      p.features.length ? (
        <ExpandableText text={p.features.map((f) => `• ${f}`).join('\n')} />
      ) : (
        <span className="text-ink-subtle">—</span>
      ),
  },
  {
    key: 'subscribers',
    header: 'Active subs',
    hideBelow: 'md',
    className: 'text-right',
    cell: (p) => (
      <span className="text-ink-muted">{p.activeSubscribers ?? '—'}</span>
    ),
  },
  {
    key: 'stripe',
    header: 'Stripe Price ID',
    hideBelow: 'lg',
    cell: (p) =>
      p.stripePriceId ? (
        <code className="rounded bg-paper px-1.5 py-0.5 text-xs text-ink-muted">
          {p.stripePriceId}
        </code>
      ) : (
        <span className="text-xs text-danger">Not set</span>
      ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (p) => (
      <Chip tone={p.active ? 'success' : 'neutral'}>
        {p.active ? 'Active' : 'Inactive'}
      </Chip>
    ),
  },
]

const transactionColumns: Column<AdminTransaction>[] = [
  {
    key: 'date',
    header: 'Date',
    className: 'whitespace-nowrap',
    cell: (tx) => <span className="text-ink-muted">{formatDate(tx.createdAt, true)}</span>,
  },
  {
    key: 'account',
    header: 'Account',
    cell: (tx) => (
      <CellStack
        primary={
          <Link to={`/users/${tx.userId}`} className="hover:underline">
            @{tx.username}
          </Link>
        }
        secondary={tx.email}
      />
    ),
  },
  {
    key: 'plan',
    header: 'Plan',
    cell: (tx) => (
      <span className="capitalize text-ink-muted">{planLabel(tx.planCode)}</span>
    ),
  },
  {
    key: 'description',
    header: 'Description',
    cell: (tx) => (
      <div>
        <ExpandableText text={tx.description} />
        <span className="text-xs capitalize text-ink-subtle">
          {tx.type.replace(/_/g, ' ')}
        </span>
      </div>
    ),
  },
  {
    key: 'amount',
    header: 'Amount',
    className: 'whitespace-nowrap text-right',
    cell: (tx) => (
      <span className="font-medium text-ink">{formatPrice(tx.amount, tx.currency)}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (tx) => (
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
    ),
  },
  {
    key: 'invoice',
    header: 'Invoice',
    hideBelow: 'xl',
    cell: (tx) =>
      tx.stripeInvoiceId ? (
        <code className="rounded bg-paper px-1.5 py-0.5 text-xs text-ink-muted">
          {tx.stripeInvoiceId}
        </code>
      ) : (
        <span className="text-ink-subtle">—</span>
      ),
  },
]

function TransactionsTab() {
  const list = usePaginatedList<AdminTransaction>({
    queryKey: ['admin', 'transactions'],
    endpoint: '/admin/billing/transactions',
    itemsKey: 'transactions',
    filterKeys: ['status'],
  })
  return (
    <DataTable
      list={list}
      columns={transactionColumns}
      rowKey={(tx) => tx.id}
      itemLabel="transactions"
      searchPlaceholder="Search account, plan, invoice"
      emptyMessage="No transactions recorded yet. They appear after Stripe processes a payment."
      filters={
        <FilterSelect
          label="Status"
          value={list.filters.status}
          onChange={(v) => list.setFilter('status', v)}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'succeeded', label: 'Succeeded' },
            { value: 'failed', label: 'Failed' },
            { value: 'pending', label: 'Pending' },
            { value: 'refunded', label: 'Refunded' },
          ]}
        />
      }
      actions={(tx) => [
        {
          label: 'View account',
          icon: <EyeIcon weight="bold" />,
          to: `/users/${tx.userId}`,
        },
        {
          label: 'Copy invoice ID',
          icon: <CopyIcon weight="bold" />,
          hidden: !tx.stripeInvoiceId,
          onSelect: () =>
            void navigator.clipboard
              .writeText(tx.stripeInvoiceId ?? '')
              .then(() => toast.success('Invoice ID copied.')),
        },
      ]}
    />
  )
}

// ——— Main page ———

const TABS = ['plans', 'student', 'company', 'transactions'] as const

export function AdminSubscriptionsPage() {
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const [tab, setTab] = useUrlTab(TABS, 'plans')
  const plans = usePaginatedList<Plan>({
    queryKey: ['admin', 'plans'],
    endpoint: '/admin/plans',
    itemsKey: 'plans',
    filterKeys: ['audience'],
    enabled: tab === 'plans',
  })
  const [editing, setEditing] = useState<Omit<
    Plan,
    'createdAt' | 'updatedAt' | 'activeSubscribers'
  > | null>(null)
  const [isNewPlan, setIsNewPlan] = useState(false)

  const load = plans.refresh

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

  function deletePlan(plan: Plan) {
    ask({
      title: `Delete plan “${plan.name}”?`,
      description: 'This cannot be undone. Plans with subscribers cannot be deleted.',
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/plans/${plan.code}`, { method: 'DELETE' })
          toast.success('Plan deleted.')
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not delete plan.',
          )
        }
      },
    })
  }

  return (
    <>
      <PageHeader
        title="Subscriptions"
        description="Manage subscription plans and view entitlements from Stripe."
      />

      <Tabs
        label="Subscription sections"
        active={tab}
        onChange={(key) => setTab(key as (typeof TABS)[number])}
        items={[
          {
            key: 'plans',
            label: 'Plans',
            count: tab === 'plans' ? plans.pagination?.total : undefined,
          },
          { key: 'student', label: 'Student subs' },
          { key: 'company', label: 'Company subs' },
          { key: 'transactions', label: 'Transactions' },
        ]}
      />

      {tab === 'plans' ? (
        <DataTable
          list={plans}
          columns={planColumns}
          rowKey={(p) => p.code}
          itemLabel="plans"
          searchPlaceholder="Search plan name, code or Stripe price"
          emptyMessage="No plans yet. Create your first subscription plan."
          filters={
            <FilterSelect
              label="Audience"
              value={plans.filters.audience}
              onChange={(v) => plans.setFilter('audience', v)}
              options={[
                { value: '', label: 'All audiences' },
                { value: 'student', label: 'Student' },
                { value: 'company', label: 'Company' },
              ]}
            />
          }
          toolbarActions={
            <Button type="button" onClick={startCreate}>
              <PlusIcon weight="bold" aria-hidden />
              New plan
            </Button>
          }
          actions={(p) => [
            {
              label: 'Edit plan',
              icon: <PencilSimpleIcon weight="bold" />,
              onSelect: () => startEdit(p),
            },
            {
              label: 'Delete plan',
              icon: <TrashIcon weight="bold" />,
              tone: 'danger',
              onSelect: () => deletePlan(p),
            },
          ]}
        />
      ) : null}

      {editing ? (
        <PlanFormDrawer
          key={isNewPlan ? 'new' : editing.code}
          initial={editing}
          isNew={isNewPlan}
          onSaved={() => {
            setEditing(null)
            void load()
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {tab === 'student' ? (
        <section>
          <p className="mt-4 text-sm text-ink-muted">
            Student premium unlocks paid career resources. Under-18s need parent
            approval before checkout.
          </p>
          <EntitlementsTab key="student" flow="student" />
        </section>
      ) : null}

      {tab === 'company' ? (
        <section>
          <p className="mt-4 text-sm text-ink-muted">
            Company subscription entitlements for project posting and talent
            access.
          </p>
          <EntitlementsTab key="company" flow="company" />
        </section>
      ) : null}

      {tab === 'transactions' ? (
        <section>
          <p className="mt-4 text-sm text-ink-muted">
            All payments logged from Stripe webhook events.
          </p>
          <TransactionsTab />
        </section>
      ) : null}

      {confirmDialog}
    </>
  )
}