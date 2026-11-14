import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { roleLabel, type UserRole } from '../../lib/roles'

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
  pictureUrl: string | null
  access: { viewFull: boolean; domain: string }
}

export function AdminUserDetailPage() {
  const { id } = useParams()
  const { can } = useAuth()
  const [data, setData] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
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

  useEffect(() => {
    void load()
  }, [load])

  function setStatus(status: 'active' | 'suspended') {
    if (!data) return
    const u = data.user
    ask({
      title: status === 'suspended' ? `Suspend @${u.username}?` : `Reactivate @${u.username}?`,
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
            err instanceof ApiError
              ? err.message
              : 'Could not update company.',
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

  const titleName =
    data?.user.role === 'company'
      ? String(data.profile?.company_name ?? data.user.username)
      : String(
          data?.profile?.display_name ?? data?.user.username ?? 'Profile',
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
            to={data?.user.role === 'company' ? '/companies' : '/users'}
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
            <Chip tone={data.user.status === 'active' ? 'success' : 'danger'}>
              {data.user.status}
            </Chip>
            {data.user.role !== 'admin' &&
            data.user.role !== 'moderator' &&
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
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setStatus('active')}
                  >
                    Reactivate
                  </Button>
                )}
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
                  {new Date(data.user.created_at).toLocaleDateString()}
                </dd>
              </div>
            </dl>

            {data.user.role === 'student' && data.profile ? (
              <section>
                <h2 className="text-lg font-semibold text-ink">
                  Student profile
                </h2>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-muted">Display name</dt>
                    <dd className="text-ink">
                      {String(data.profile.display_name ?? '—')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Major</dt>
                    <dd className="text-ink">
                      {String(data.profile.major ?? '—')}
                    </dd>
                  </div>
                  {data.access.viewFull ? (
                    <>
                      <div>
                        <dt className="text-ink-muted">Date of birth</dt>
                        <dd className="text-ink">
                          {String(data.profile.date_of_birth ?? '—')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Parent email</dt>
                        <dd className="text-ink">
                          {String(data.profile.parent_email ?? '—')}
                        </dd>
                      </div>
                    </>
                  ) : null}
                  <div>
                    <dt className="text-ink-muted">Public career</dt>
                    <dd className="text-ink">
                      {data.profile.public_suspended
                        ? 'Suspended'
                        : data.profile.is_public
                          ? 'Opted in'
                          : 'Private'}
                      {data.profile.public_slug
                        ? ` · /career/${String(data.profile.public_slug)}`
                        : ''}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-ink-muted">Headline</dt>
                    <dd className="text-ink">
                      {String(data.profile.headline ?? '—')}
                    </dd>
                  </div>
                </dl>
                <p className="mt-4">
                  <Link
                    className="text-sm font-medium text-brand hover:underline"
                    to="/career"
                  >
                    Manage career profiles →
                  </Link>
                </p>
              </section>
            ) : null}

            {data.user.role === 'parent' && data.profile ? (
              <section>
                <h2 className="text-lg font-semibold text-ink">
                  Parent profile
                </h2>
                <p className="mt-2 text-sm text-ink">
                  Display name:{' '}
                  {String(data.profile.display_name ?? '—')}
                </p>
                <h3 className="mt-6 text-sm font-semibold text-ink">
                  Linked children
                </h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {Array.isArray(data.profile.children) &&
                  (data.profile.children as unknown[]).length > 0 ? (
                    (
                      data.profile.children as Array<{
                        username: string
                        display_name: string
                        status: string
                      }>
                    ).map((c) => (
                      <li key={c.username} className="text-ink">
                        {c.display_name} (@{c.username}) — {c.status}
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
                <h2 className="text-lg font-semibold text-ink">
                  Company profile
                </h2>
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
                      <Chip tone="neutral">
                        {String(data.profile.verification_status ?? '—')}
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
                {canVerify ? (
                  <div className="mt-4 flex flex-wrap gap-2">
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
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => setCompanyVerification('suspended')}
                    >
                      Suspend posting
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        </div>
      )}
      {confirmDialog}
    </AppShell>
  )
}
