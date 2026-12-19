import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlusIcon } from '@phosphor-icons/react'
import { AppShell } from '../../components/layout/AppShell'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DateField } from '../../components/ui/DateField'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { SlideOver } from '../../components/ui/SlideOver'
import { Switch } from '../../components/ui/Switch'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatDateOnly, formatDateTime, isPastIsoDate } from '../../lib/dates'
import { roleLabel, type UserRole } from '../../lib/roles'
import { ageFromDob, linkStatusChip } from './accountShared'

type Detail = {
  user: {
    id: string
    username: string
    role: UserRole
    status: string
    created_at: string
    email?: string
    email_verified_at?: string | null
    emailRedacted?: boolean
  }
  profile: Record<string, unknown> | null
  student?: StudentExtras | null
  pictureUrl: string | null
  access: { viewFull: boolean; domain: string }
}

type StudentExtras = {
  parents: Array<{
    id: string
    username: string
    displayName: string | null
    email?: string
    status: string
    confirmedAt: string | null
    linkedAt: string
  }>
  invitations: Array<{
    id: string
    parentEmail: string
    sentAt: string
    expiresAt: string
    status: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'expired'
  }>
  premium: {
    active: boolean
    planCode: string | null
    planName: string | null
    status: string | null
    currentPeriodEnd: string | null
  }
  survey: {
    submittedAt: string
    region: string | null
    schoolClass: string | null
    otherCountry: string | null
    answers: Array<{ question: string; answer: string[] }>
    suggestions: Array<{
      projectId: string
      title: string
      field: string | null
    }>
  } | null
}

const REGION_LABELS: Record<string, string> = {
  NG: 'Nigeria',
  US: 'United States',
  CA: 'Canada',
  'GB-ENG': 'United Kingdom (England)',
  OTHER: 'Other',
}

function Field({
  label,
  children,
  wide,
}: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
        {label}
      </dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">
        {children}
      </dd>
    </div>
  )
}

function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-lg border border-line bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-sm text-ink-muted">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function textOrDash(value: unknown) {
  const text = value == null ? '' : String(value).trim()
  return text || <span className="text-ink-subtle">Not provided</span>
}

function invitationTone(status: string) {
  if (status === 'accepted') return 'success' as const
  if (status === 'pending') return 'waiting' as const
  return 'neutral' as const
}

function StudentSections({
  profile,
  extras,
  viewFull,
}: {
  profile: Record<string, unknown>
  extras: StudentExtras | null | undefined
  viewFull: boolean
}) {
  const dob = profile.date_of_birth as string | null | undefined
  const age = ageFromDob(dob)
  const created = profile.created_at
    ? new Date(String(profile.created_at))
    : null
  const updated = profile.updated_at
    ? new Date(String(profile.updated_at))
    : null
  const editedSinceSignup =
    created && updated && updated.getTime() - created.getTime() > 60_000
  const premium = extras?.premium

  return (
    <>
      <Panel
        title="Sign-up details"
        description={
          viewFull
            ? editedSinceSignup
              ? `Supplied during onboarding${created ? ` on ${formatDateOnly(created)}` : ''}. Last changed ${formatDateTime(String(profile.updated_at))}.`
              : `Supplied during onboarding${created ? ` on ${formatDateOnly(created)}` : ''}.`
            : 'You can see basic details only. Full sign-up answers need the “view full” student permission.'
        }
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label="Display name">{textOrDash(profile.display_name)}</Field>
          <Field label="Major / field of interest">
            {textOrDash(profile.major)}
          </Field>
          {viewFull ? (
            <>
              <Field label="Date of birth">
                {dob ? (
                  <>
                    {formatDateOnly(dob)}
                    {age != null ? (
                      <span className="text-ink-muted"> · {age} years old</span>
                    ) : null}
                  </>
                ) : (
                  textOrDash(null)
                )}
              </Field>
              <Field label="Parent / guardian email given">
                {textOrDash(profile.parent_email)}
              </Field>
              <Field label="Strengths" wide>
                {textOrDash(profile.strengths)}
              </Field>
              <Field label="Last creative project" wide>
                {textOrDash(profile.last_creative_project)}
              </Field>
            </>
          ) : null}
          <Field label="Headline" wide>
            {textOrDash(profile.headline)}
          </Field>
        </dl>
      </Panel>

      {extras ? (
        <Panel
          title="Parents & guardians"
          description="Accounts linked to this student and invitations the student sent."
        >
          {extras.parents.length > 0 ? (
            <ul className="divide-y divide-line rounded-md border border-line">
              {extras.parents.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/parents/${p.id}`}
                      className="font-medium text-ink hover:underline"
                    >
                      {p.displayName || `@${p.username}`}
                    </Link>
                    <p className="truncate text-xs text-ink-muted">
                      @{p.username}
                      {p.email ? ` · ${p.email}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-xs text-ink-muted">
                    {linkStatusChip(p.status)}
                    <span>
                      {p.confirmedAt
                        ? `Confirmed ${formatDateOnly(p.confirmedAt)}`
                        : `Requested ${formatDateOnly(p.linkedAt)}`}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">
              No linked parent or guardian.
            </p>
          )}

          {viewFull && extras.invitations.length > 0 ? (
            <>
              <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Invitations sent
              </h3>
              <ul className="mt-2 space-y-2">
                {extras.invitations.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <span className="break-all text-ink">
                      {inv.parentEmail}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-ink-muted">
                      Sent {formatDateOnly(inv.sentAt)}
                      <Chip tone={invitationTone(inv.status)}>
                        {inv.status}
                      </Chip>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Panel>
      ) : null}

      <Panel title="Plan & career page">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan">
            {!premium ? (
              <span className="text-ink-subtle">—</span>
            ) : premium.active ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                <Chip tone="success">Premium</Chip>
                <span className="text-ink-muted">
                  {premium.planName}
                  {premium.currentPeriodEnd
                    ? ` · renews ${formatDateOnly(premium.currentPeriodEnd)}`
                    : ''}
                </span>
              </span>
            ) : premium.status ? (
              <span className="text-ink-muted">
                Free · last subscription {premium.status.replace(/_/g, ' ')}
              </span>
            ) : (
              <span className="text-ink-muted">Free</span>
            )}
          </Field>
          <Field label="Public career page">
            {profile.public_suspended ? (
              <Chip tone="danger">Suspended</Chip>
            ) : profile.is_public ? (
              <Chip tone="success">Public</Chip>
            ) : (
              <span className="text-ink-muted">Private</span>
            )}
            {profile.public_slug ? (
              <span className="text-ink-muted">
                {' '}
                · /career/{String(profile.public_slug)}
              </span>
            ) : null}
          </Field>
        </dl>
        <p className="mt-4">
          <Link
            className="text-sm font-medium text-brand hover:underline"
            to="/career"
          >
            Manage career profiles →
          </Link>
        </p>
      </Panel>

      {viewFull && extras ? (
        <Panel
          title="Career survey"
          description={
            extras?.survey
              ? `Latest answers, submitted ${formatDateTime(extras.survey.submittedAt)}.`
              : undefined
          }
        >
          {extras?.survey ? (
            <>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="Country / region">
                  {extras.survey.region === 'OTHER' &&
                  extras.survey.otherCountry
                    ? extras.survey.otherCountry
                    : textOrDash(
                        REGION_LABELS[extras.survey.region ?? ''] ??
                          extras.survey.region,
                      )}
                </Field>
                <Field label="School class / year">
                  {textOrDash(extras.survey.schoolClass?.replace(/_/g, ' '))}
                </Field>
                {extras.survey.answers.map((a, i) => (
                  <Field key={i} label={a.question} wide>
                    {a.answer.filter(Boolean).join(', ') || textOrDash(null)}
                  </Field>
                ))}
              </dl>
              {extras.survey.suggestions.length > 0 ? (
                <>
                  <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                    Projects suggested to them
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
                    {extras.survey.suggestions.map((s) => (
                      <li key={s.projectId}>
                        {s.title}
                        {s.field ? (
                          <span className="text-ink-muted"> · {s.field}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-ink-muted">
              This student has not completed the career survey while signed in.
            </p>
          )}
        </Panel>
      ) : null}
    </>
  )
}

type CompanyProject = {
  id: string
  title: string
  field: string
  status: string
  isPaid: boolean
  currency: string | null
  deadline: string | null
  createdAt: string
}

function verificationTone(status: string) {
  switch (status) {
    case 'approved':
      return 'success' as const
    case 'pending':
      return 'waiting' as const
    default:
      return 'danger' as const
  }
}

export function AdminUserDetailPage() {
  const { id } = useParams()
  const { can } = useAuth()
  const [data, setData] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [creatingProject, setCreatingProject] = useState(false)
  const [projectDeadline, setProjectDeadline] = useState('')
  const [projectIsPaid, setProjectIsPaid] = useState(false)
  const [projects, setProjects] = useState<CompanyProject[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const { ask, dialog: confirmDialog } = useConfirmDialog()

  const load = useCallback(async () => {
    if (!id) return
    try {
      const res = await api<Detail>(`/admin/users/${id}`)
      setData(res)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load profile.',
      )
    }
  }, [id])

  const loadProjects = useCallback(async (companyId: string) => {
    setProjectsLoading(true)
    try {
      const res = await api<{ projects: CompanyProject[] }>(
        `/admin/companies/${companyId}/projects`,
      )
      setProjects(res.projects)
    } catch {
      setProjects([])
    } finally {
      setProjectsLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (data?.user.role === 'company') {
      void loadProjects(data.user.id)
    } else {
      setProjects([])
    }
  }, [data?.user.id, data?.user.role, loadProjects])

  function setStatus(status: 'active' | 'suspended') {
    if (!data) return
    const u = data.user
    ask({
      title:
        status === 'suspended'
          ? `Suspend @${u.username}?`
          : `Reactivate @${u.username}?`,
      description:
        status === 'suspended'
          ? 'They will be signed out and cannot use the platform until reactivated.'
          : 'They will be able to sign in again.',
      confirmLabel: status === 'suspended' ? 'Suspend' : 'Reactivate',
      tone: status === 'suspended' ? 'danger' : 'primary',
      reason: {
        label: 'Reason',
        placeholder: 'Why is this change being made?',
        required: true,
      },
      onConfirm: async (reason) => {
        setBusy(true)
        try {
          await api(`/admin/users/${u.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status, reason }),
          })
          toast.success(
            status === 'suspended' ? 'User suspended.' : 'User reactivated.',
          )
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not update user.',
          )
        } finally {
          setBusy(false)
        }
      },
    })
  }

  async function cancelDeletion() {
    if (!data) return
    setBusy(true)
    try {
      await api(`/admin/users/${data.user.id}/deletion/cancel`, {
        method: 'POST',
      })
      toast.success('Account deletion cancelled.')
      await load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not cancel deletion.',
      )
    } finally {
      setBusy(false)
    }
  }

  function setCompanyVerification(
    verificationStatus: 'approved' | 'rejected' | 'suspended' | 'pending',
  ) {
    if (!data) return
    ask({
      title: `Mark company as ${verificationStatus}?`,
      description: String(data.profile?.company_name ?? data.user.username),
      confirmLabel: 'Confirm',
      tone:
        verificationStatus === 'rejected' || verificationStatus === 'suspended'
          ? 'danger'
          : 'primary',
      reason: {
        label: 'Reason',
        placeholder: 'Optional note for the audit log',
        required:
          verificationStatus === 'rejected' ||
          verificationStatus === 'suspended',
      },
      onConfirm: async (reason) => {
        setBusy(true)
        try {
          await api(`/admin/companies/${data.user.id}/verification`, {
            method: 'PATCH',
            body: JSON.stringify({
              verificationStatus,
              reason: reason || undefined,
            }),
          })
          toast.success(`Company marked as ${verificationStatus}.`)
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not update company.',
          )
        } finally {
          setBusy(false)
        }
      },
    })
  }

  const canSuspend = can([
    'users.suspend',
    'students.suspend',
    'parents.suspend',
    'companies.suspend',
  ])
  const canVerify = can(['companies.verify', 'companies.suspend'])
  const canCreateProject = can(['projects.moderate', 'companies.verify'])
  const canEditProfile = Boolean(data?.access.viewFull)

  async function onSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!data || !canEditProfile) return
    const fd = new FormData(e.currentTarget)
    setSavingProfile(true)
    try {
      let body: Record<string, unknown> = {}
      if (data.user.role === 'student') {
        body = {
          displayName: String(fd.get('displayName') ?? '').trim(),
          major: String(fd.get('major') ?? '').trim() || null,
          strengths: String(fd.get('strengths') ?? '').trim() || null,
          lastCreativeProject:
            String(fd.get('lastCreativeProject') ?? '').trim() || null,
          headline: String(fd.get('headline') ?? '').trim() || null,
        }
      } else if (data.user.role === 'parent') {
        body = {
          displayName: String(fd.get('displayName') ?? '').trim(),
        }
      } else if (data.user.role === 'company') {
        body = {
          companyName: String(fd.get('companyName') ?? '').trim(),
          website: String(fd.get('website') ?? '').trim() || null,
          details: String(fd.get('details') ?? '').trim() || null,
        }
      }
      const res = await api<{ ok: boolean; notifiedCount?: number }>(
        `/admin/users/${data.user.id}/profile`,
        {
          method: 'PATCH',
          body: JSON.stringify(body),
        },
      )
      const notified = res.notifiedCount ?? 0
      toast.success(
        notified > 0
          ? `Profile updated. Notification sent to ${notified} recipient${notified === 1 ? '' : 's'}.`
          : 'Profile updated.',
      )
      setEditing(false)
      await load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not save profile.',
      )
    } finally {
      setSavingProfile(false)
    }
  }

  async function onCreateProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!data || data.user.role !== 'company') return
    const form = e.currentTarget
    const fd = new FormData(form)
    const labels = String(fd.get('labels') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (projectDeadline && isPastIsoDate(projectDeadline)) {
      toast.error('Deadline cannot be in the past.')
      return
    }
    setCreatingProject(true)
    try {
      await api(`/admin/companies/${data.user.id}/projects`, {
        method: 'POST',
        body: JSON.stringify({
          title: String(fd.get('title') ?? '').trim(),
          field: String(fd.get('field') ?? '').trim(),
          description: String(fd.get('description') ?? '').trim(),
          deliverables: String(fd.get('deliverables') ?? '').trim(),
          deadline: projectDeadline.trim() || undefined,
          isPaid: fd.get('isPaid') === 'on',
          currency: 'USD',
          labels,
          publish: true,
        }),
      })
      toast.success('Project created for this company.')
      form.reset()
      setProjectDeadline('')
      setProjectIsPaid(false)
      setShowProjectForm(false)
      await loadProjects(data.user.id)
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not create project.',
      )
    } finally {
      setCreatingProject(false)
    }
  }

  const titleName =
    data?.user.role === 'company'
      ? String(data.profile?.company_name ?? data.user.username)
      : String(data?.profile?.display_name ?? data?.user.username ?? 'Profile')

  const verificationStatus = String(
    data?.profile?.verification_status ?? 'pending',
  )

  return (
    <AppShell>
      <PageHeader
        title={data ? titleName : 'Profile'}
        description={
          data
            ? `${roleLabel(data.user.role)} · @${data.user.username}`
            : 'Loading account details…'
        }
        actions={
          <Button
            variant="tertiary"
            to={
              data?.user.role === 'company'
                ? '/companies'
                : data?.user.role === 'student'
                  ? '/students'
                  : data?.user.role === 'parent'
                    ? '/parents'
                    : '/users'
            }
          >
            ← Back
          </Button>
        }
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {!data ? (
        <p className="mt-8 text-ink-muted">Loading…</p>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <div className="flex flex-col items-start gap-3">
            <Avatar src={data.pictureUrl} name={titleName} size="lg" />
            <Chip
              tone={
                data.user.status === 'active'
                  ? 'success'
                  : data.user.status === 'pending_deletion'
                    ? 'waiting'
                    : 'danger'
              }
            >
              {data.user.status === 'pending_deletion'
                ? 'pending deletion'
                : data.user.status}
            </Chip>
            {data.user.status === 'pending_deletion' && canSuspend ? (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void cancelDeletion()}
              >
                Cancel deletion
              </Button>
            ) : null}
            {data.user.role !== 'admin' &&
            data.user.role !== 'moderator' &&
            data.user.status !== 'pending_deletion' &&
            canSuspend ? (
              <div className="flex flex-col gap-2">
                {data.user.status === 'active' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setStatus('suspended')}
                  >
                    Suspend
                  </Button>
                ) : data.user.status === 'suspended' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setStatus('active')}
                  >
                    Reactivate
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-8">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-muted">Username</dt>
                <dd className="font-medium text-ink">@{data.user.username}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Role</dt>
                <dd className="font-medium text-ink">
                  {roleLabel(data.user.role)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Email</dt>
                <dd className="font-medium text-ink">
                  {data.user.emailRedacted || !data.user.email
                    ? '—'
                    : data.user.email}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Joined</dt>
                <dd className="font-medium text-ink">
                  {formatDateTime(data.user.created_at)}
                </dd>
              </div>
            </dl>

            {data.user.role === 'student' && data.profile ? (
              <section>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-ink">
                    Student profile
                  </h2>
                  {canEditProfile ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setEditing((v) => !v)}
                    >
                      {editing ? 'Cancel edit' : 'Edit profile'}
                    </Button>
                  ) : null}
                </div>
                {editing && canEditProfile ? (
                  <form onSubmit={onSaveProfile} className="mt-4 space-y-3">
                    <Input
                      name="displayName"
                      label="Display name"
                      required
                      defaultValue={String(data.profile.display_name ?? '')}
                    />
                    <Input
                      name="major"
                      label="Major / field"
                      defaultValue={String(data.profile.major ?? '')}
                    />
                    <Input
                      name="headline"
                      label="Headline"
                      defaultValue={String(data.profile.headline ?? '')}
                    />
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-semibold text-ink">Strengths</span>
                      <textarea
                        name="strengths"
                        rows={3}
                        defaultValue={String(data.profile.strengths ?? '')}
                        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
                      />
                    </label>
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-semibold text-ink">
                        Last creative project
                      </span>
                      <textarea
                        name="lastCreativeProject"
                        rows={3}
                        defaultValue={String(
                          data.profile.last_creative_project ?? '',
                        )}
                        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
                      />
                    </label>
                    <Button type="submit" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : 'Save profile'}
                    </Button>
                  </form>
                ) : (
                  <div className="mt-4 space-y-4">
                    <StudentSections
                      profile={data.profile}
                      extras={data.student}
                      viewFull={data.access.viewFull}
                    />
                  </div>
                )}
              </section>
            ) : null}

            {data.user.role === 'parent' && data.profile ? (
              <section>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-ink">
                    Parent profile
                  </h2>
                  {canEditProfile ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setEditing((v) => !v)}
                    >
                      {editing ? 'Cancel edit' : 'Edit profile'}
                    </Button>
                  ) : null}
                </div>
                {editing && canEditProfile ? (
                  <form onSubmit={onSaveProfile} className="mt-4 space-y-3">
                    <Input
                      name="displayName"
                      label="Display name"
                      required
                      defaultValue={String(data.profile.display_name ?? '')}
                    />
                    <Button type="submit" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : 'Save profile'}
                    </Button>
                  </form>
                ) : (
                  <p className="mt-2 text-sm text-ink">
                    Display name: {String(data.profile.display_name ?? '—')}
                  </p>
                )}
                <h3 className="mt-6 text-sm font-semibold text-ink">
                  Linked children
                </h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {Array.isArray(data.profile.children) &&
                  (data.profile.children as unknown[]).length > 0 ? (
                    (
                      data.profile.children as Array<{
                        id?: string
                        username: string
                        display_name: string
                        status: string
                      }>
                    ).map((c) => (
                      <li
                        key={c.username}
                        className="flex flex-wrap items-center gap-2 text-ink"
                      >
                        {c.id ? (
                          <Link
                            to={`/students/${c.id}`}
                            className="font-medium hover:underline"
                          >
                            {c.display_name}
                          </Link>
                        ) : (
                          <span className="font-medium">{c.display_name}</span>
                        )}
                        <span className="text-ink-muted">@{c.username}</span>
                        {linkStatusChip(c.status)}
                      </li>
                    ))
                  ) : (
                    <li className="text-ink-muted">No linked students</li>
                  )}
                </ul>
              </section>
            ) : null}

            {data.user.role === 'company' && data.profile ? (
              <section>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-ink">
                    Company profile
                  </h2>
                  {canEditProfile ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setEditing((v) => !v)}
                    >
                      {editing ? 'Cancel edit' : 'Edit profile'}
                    </Button>
                  ) : null}
                </div>

                {editing && canEditProfile ? (
                  <form onSubmit={onSaveProfile} className="mt-4 space-y-3">
                    <Input
                      name="companyName"
                      label="Company name"
                      required
                      defaultValue={String(data.profile.company_name ?? '')}
                    />
                    <Input
                      name="website"
                      label="Website"
                      type="url"
                      defaultValue={String(data.profile.website ?? '')}
                    />
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-semibold text-ink">Details</span>
                      <textarea
                        name="details"
                        rows={4}
                        defaultValue={String(data.profile.details ?? '')}
                        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
                      />
                    </label>
                    <Button type="submit" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : 'Save profile'}
                    </Button>
                  </form>
                ) : (
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-ink-muted">Company</dt>
                      <dd className="text-ink">
                        {String(data.profile.company_name ?? '—')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Verification</dt>
                      <dd>
                        <Chip tone={verificationTone(verificationStatus)}>
                          {verificationStatus}
                        </Chip>
                      </dd>
                    </div>
                    {data.access.viewFull ? (
                      <>
                        <div>
                          <dt className="text-ink-muted">Website</dt>
                          <dd className="break-all text-ink">
                            {String(data.profile.website ?? '—')}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="text-ink-muted">Details</dt>
                          <dd className="whitespace-pre-wrap text-ink">
                            {String(data.profile.details ?? '—')}
                          </dd>
                        </div>
                      </>
                    ) : null}
                  </dl>
                )}

                {canVerify ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {verificationStatus === 'pending' ? (
                      <>
                        <Button
                          type="button"
                          disabled={busy}
                          onClick={() => setCompanyVerification('approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => setCompanyVerification('rejected')}
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                    {verificationStatus === 'approved' ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => setCompanyVerification('suspended')}
                      >
                        Suspend posting
                      </Button>
                    ) : null}
                    {verificationStatus === 'rejected' ||
                    verificationStatus === 'suspended' ? (
                      <Button
                        type="button"
                        disabled={busy}
                        onClick={() => setCompanyVerification('approved')}
                      >
                        {verificationStatus === 'suspended'
                          ? 'Restore approval'
                          : 'Approve'}
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-8 border-t border-line pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-ink">
                        Company projects
                      </h3>
                      <p className="mt-0.5 text-sm text-ink-muted">
                        Projects this company created, including ones you post
                        for them.
                      </p>
                    </div>
                    {canCreateProject ? (
                      <Button
                        type="button"
                        onClick={() => setShowProjectForm(true)}
                      >
                        <PlusIcon className="h-4 w-4" weight="bold" />
                        Create project
                      </Button>
                    ) : null}
                  </div>

                  <SlideOver
                    open={showProjectForm && canCreateProject}
                    onClose={() => {
                      setShowProjectForm(false)
                      setProjectDeadline('')
                      setProjectIsPaid(false)
                    }}
                    size="lg"
                    eyebrow="Company project"
                    title="Create project"
                    description={`Publish a project brief on behalf of ${titleName}.`}
                    footer={
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setShowProjectForm(false)
                            setProjectDeadline('')
                            setProjectIsPaid(false)
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          form="admin-company-project-form"
                          loading={creatingProject}
                        >
                          Publish project
                        </Button>
                      </>
                    }
                  >
                    <form
                      id="admin-company-project-form"
                      onSubmit={onCreateProject}
                      className="space-y-4"
                    >
                      <Input
                        name="title"
                        label="Title"
                        required
                        helperText="Shown in the student catalogue."
                      />
                      <Input
                        name="field"
                        label="Field"
                        required
                        helperText="e.g. Design, Technology, Business"
                      />
                      <label className="block space-y-1.5 text-sm">
                        <span className="font-semibold text-ink">
                          Description
                        </span>
                        <p className="text-ink-muted">
                          Context and goals for the student.
                        </p>
                        <textarea
                          name="description"
                          required
                          rows={3}
                          className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
                        />
                      </label>
                      <label className="block space-y-1.5 text-sm">
                        <span className="font-semibold text-ink">
                          Deliverables
                        </span>
                        <p className="text-ink-muted">
                          Concrete outputs the student must submit.
                        </p>
                        <textarea
                          name="deliverables"
                          required
                          rows={3}
                          className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
                        />
                      </label>
                      <DateField
                        name="deadline"
                        label="Deadline"
                        tip="Cannot be in the past."
                        helperText="Leave blank if flexible."
                        value={projectDeadline}
                        onChange={(e) => setProjectDeadline(e.target.value)}
                        disallowPast
                      />
                      <Input
                        name="labels"
                        label="Labels"
                        placeholder="Comma-separated"
                        helperText="Optional discovery tags."
                      />
                      <Switch
                        name="isPaid"
                        checked={projectIsPaid}
                        onChange={setProjectIsPaid}
                        label="Paid project (currency fixed to USD)"
                      />
                    </form>
                  </SlideOver>

                  {projectsLoading ? (
                    <p className="mt-4 text-sm text-ink-muted">
                      Loading projects…
                    </p>
                  ) : projects.length === 0 ? (
                    <p className="mt-4 text-sm text-ink-muted">
                      No projects yet. Use Create project to post one on their
                      behalf.
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-line rounded-md border border-line">
                      {projects.map((p) => (
                        <li
                          key={p.id}
                          className="flex flex-wrap items-start justify-between gap-2 px-3 py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-ink">
                              {p.title}
                            </p>
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {p.field}
                              {p.isPaid ? ' · Paid (USD)' : ' · Unpaid'}
                              {p.deadline
                                ? ` · Due ${new Date(p.deadline).toLocaleDateString()}`
                                : ''}
                            </p>
                          </div>
                          <Chip
                            tone={
                              p.status === 'published' ? 'success' : 'neutral'
                            }
                          >
                            {p.status}
                          </Chip>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      )}
      {confirmDialog}
    </AppShell>
  )
}
