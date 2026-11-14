import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BuildingsIcon,
  StudentIcon,
  BriefcaseIcon,
  UsersThreeIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { AppShell } from '../../components/layout/AppShell'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { ApiError, api } from '../../lib/api'
import { useAuth } from '../../lib/auth'

type OverviewResponse = {
  stats: {
    students: number | null
    parents: number | null
    companiesApproved: number | null
    projectsPublished: number
    publicCareerProfiles: number | null
    staff: number | null
  }
  needsAttention: Array<{
    id: string
    label: string
    count: number
    tone: 'warning' | 'danger'
    href: string
  }>
  recentActivity: Array<{
    id: string
    action: string
    targetType: string
    targetId: string | null
    reason: string | null
    actorUsername: string | null
    createdAt: string
  }>
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: number | null
  icon: typeof StudentIcon
  tone: 'brand' | 'teal' | 'info' | 'warning'
}) {
  const tones = {
    brand: 'bg-accent-subtle text-brand',
    teal: 'bg-teal-subtle text-teal',
    info: 'bg-info-subtle text-info',
    warning: 'bg-warning-subtle text-warning',
  }
  return (
    <article className="rounded-lg border border-line bg-surface p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
            {label}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink">
            {value == null ? '—' : value.toLocaleString()}
          </p>
        </div>
        <span
          className={`inline-flex h-10 w-10 items-center justify-center rounded-md ${tones[tone]}`}
        >
          <Icon className="h-5 w-5" weight="duotone" />
        </span>
      </div>
    </article>
  )
}

function formatAction(action: string) {
  return action.replace(/_/g, ' ')
}

export function AdminOverviewPage() {
  const { user } = useAuth()
  const [data, setData] = useState<OverviewResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await api<OverviewResponse>('/admin/overview')
      setData(res)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load overview.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <AppShell>
      <PageHeader
        title="Dashboard overview"
        description={`Welcome back, ${user?.username ?? 'Admin'}. Operate with clarity — one next action at a time.`}
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active students"
          value={data?.stats.students ?? null}
          icon={StudentIcon}
          tone="brand"
        />
        <StatCard
          label="Approved companies"
          value={data?.stats.companiesApproved ?? null}
          icon={BuildingsIcon}
          tone="teal"
        />
        <StatCard
          label="Published projects"
          value={data?.stats.projectsPublished ?? null}
          icon={BriefcaseIcon}
          tone="info"
        />
        <StatCard
          label="Staff accounts"
          value={data?.stats.staff ?? null}
          icon={UsersThreeIcon}
          tone="warning"
        />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <section className="rounded-lg border border-line bg-surface p-5 lg:col-span-2">
          <div className="flex items-center gap-2">
            <WarningCircleIcon
              className="h-5 w-5 text-warning"
              weight="duotone"
            />
            <h2 className="text-lg font-semibold text-ink">Needs attention</h2>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            Queues that usually need a staff decision.
          </p>

          {!data ? (
            <p className="mt-6 text-sm text-ink-muted">Loading…</p>
          ) : data.needsAttention.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">
              Nothing urgent right now.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.needsAttention.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.href}
                    className="flex items-center justify-between gap-3 rounded-md border border-line bg-paper/60 px-3 py-3 transition-colors hover:border-brand/40 hover:bg-accent-subtle"
                  >
                    <span className="text-sm font-medium text-ink">
                      {item.label}
                    </span>
                    <Chip
                      tone={item.tone === 'danger' ? 'danger' : 'waiting'}
                    >
                      {item.count} pending
                    </Chip>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Link
              to="/companies"
              className="rounded-md border border-line px-3 py-2 text-center text-sm font-semibold text-ink-muted hover:bg-paper hover:text-ink"
            >
              Review companies
            </Link>
            <Link
              to="/career"
              className="rounded-md border border-line px-3 py-2 text-center text-sm font-semibold text-ink-muted hover:bg-paper hover:text-ink"
            >
              Career moderation
            </Link>
          </div>
        </section>

        <section className="rounded-lg border border-line bg-surface p-5 lg:col-span-3">
          <h2 className="text-lg font-semibold text-ink">Recent activity</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Last 10 platform events and administrative actions.
          </p>

          {!data ? (
            <p className="mt-6 text-sm text-ink-muted">Loading…</p>
          ) : data.recentActivity.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">
              No audit events yet, or you don’t have audit.view privilege.
            </p>
          ) : (
            <div
              className={`mt-4 ${
                data.recentActivity.length > 4
                  ? 'max-h-[14.5rem] overflow-y-auto scrollbar-thin pr-1'
                  : ''
              }`}
            >
              <ul className="divide-y divide-line">
                {data.recentActivity.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex flex-wrap items-start justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium capitalize text-ink">
                        {formatAction(ev.action)}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {ev.targetType}
                        {ev.actorUsername ? ` · by @${ev.actorUsername}` : ''}
                        {ev.reason ? ` · ${ev.reason}` : ''}
                      </p>
                    </div>
                    <time className="text-xs text-ink-subtle">
                      {new Date(ev.createdAt).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {(data?.stats.parents != null ||
        data?.stats.publicCareerProfiles != null) && (
        <section className="mt-6 grid gap-4 sm:grid-cols-2">
          {data.stats.parents != null ? (
            <article className="rounded-lg border border-line bg-surface px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Active parents
              </p>
              <p className="mt-1 text-xl font-semibold text-ink">
                {data.stats.parents.toLocaleString()}
              </p>
            </article>
          ) : null}
          {data.stats.publicCareerProfiles != null ? (
            <article className="rounded-lg border border-line bg-surface px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Public career profiles
              </p>
              <p className="mt-1 text-xl font-semibold text-ink">
                {data.stats.publicCareerProfiles.toLocaleString()}
              </p>
            </article>
          ) : null}
        </section>
      )}
    </AppShell>
  )
}
