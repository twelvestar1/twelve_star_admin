import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { toast } from '../../components/ui/Toast'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { roleLabel } from '../../lib/roles'

type Permission = {
  code: string
  category: string
  name: string
  description: string
  sort_order: number
}

type StaffRow = {
  id: string
  username: string
  email: string
  role: 'admin' | 'moderator'
  status: string
  createdAt: string
  permissions: string[]
}

const CATEGORY_LABELS: Record<string, string> = {
  users: 'Users',
  students: 'Students',
  parents: 'Parents',
  companies: 'Companies',
  career: 'Career profiles',
  content: 'Content & ops',
  billing: 'Billing',
  staff: 'Staff',
  ops: 'Operations',
}

export function AdminStaffPage() {
  const { user, can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const [staff, setStaff] = useState<StaffRow[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftGrants, setDraftGrants] = useState<string[]>([])
  const [creating, setCreating] = useState(false)

  const canCreate = can('staff.create') && user?.role === 'admin'
  const canManage = can('staff.manage_permissions') && user?.role === 'admin'

  const load = useCallback(async () => {
    try {
      const [staffRes, permRes] = await Promise.all([
        api<{ staff: StaffRow[] }>('/admin/staff'),
        api<{ permissions: Permission[] }>('/admin/permissions'),
      ])
      setStaff(staffRes.staff)
      setPermissions(permRes.permissions)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load staff.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const selected = staff.find((s) => s.id === selectedId) ?? null

  useEffect(() => {
    if (selected?.role === 'moderator') {
      setDraftGrants(selected.permissions)
    } else {
      setDraftGrants([])
    }
  }, [selected])

  const byCategory = useMemo(() => {
    const map = new Map<string, Permission[]>()
    for (const p of permissions) {
      const list = map.get(p.category) ?? []
      list.push(p)
      map.set(p.category, list)
    }
    return [...map.entries()]
  }, [permissions])

  function toggleGrant(code: string) {
    setDraftGrants((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    )
  }

  function saveGrants() {
    if (!selected || selected.role !== 'moderator') return
    ask({
      title: `Update privileges for @${selected.username}?`,
      description: `They will have ${draftGrants.length} privilege${draftGrants.length === 1 ? '' : 's'}.`,
      confirmLabel: 'Save privileges',
      onConfirm: async () => {
        try {
          await api(`/admin/staff/${selected.id}/permissions`, {
            method: 'PUT',
            body: JSON.stringify({ permissions: draftGrants }),
          })
          setFlash('Privileges updated.')
          toast.success({
            title: 'Privileges saved',
            message: `@${selected.username} now has ${draftGrants.length} privilege${draftGrants.length === 1 ? '' : 's'}.`,
          })
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Could not update privileges.'
          setError(message)
          toast.error(message)
        }
      },
    })
  }

  function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const role = String(fd.get('role') ?? 'moderator') as 'admin' | 'moderator'
    const username = String(fd.get('username') ?? '').trim()
    const email = String(fd.get('email') ?? '').trim()
    const password = String(fd.get('password') ?? '')

    ask({
      title: `Create ${role} account?`,
      description: (
        <>
          <strong>{username}</strong> ({email}) will be able to sign in to the
          admin console
          {role === 'moderator'
            ? ` with ${draftGrants.length} selected privileges.`
            : ' with full admin access.'}
        </>
      ),
      confirmLabel: 'Create staff',
      onConfirm: async () => {
        setCreating(true)
        setError(null)
        try {
          await api('/admin/staff', {
            method: 'POST',
            body: JSON.stringify({
              username,
              email,
              password,
              role,
              permissions: role === 'moderator' ? draftGrants : [],
            }),
          })
          setFlash(`Staff account @${username} created.`)
          toast.success({
            title: 'Staff created',
            message: `@${username} can sign in to the admin console.`,
          })
          form.reset()
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Could not create staff account.'
          setError(message)
          toast.error(message)
        } finally {
          setCreating(false)
        }
      },
    })
  }

  return (
    <AppShell>
      <PageHeader
        title="Staff & privileges"
        description="Create admins and moderators. Moderators only see and do what you grant."
      />

      {error ? (
        <Alert variant="danger" title="Something went wrong" className="mt-4">
          {error}
        </Alert>
      ) : null}
      {flash ? (
        <Alert variant="success" title="Updated" className="mt-4">
          {flash}
        </Alert>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold text-ink">Staff accounts</h2>
          <ul className="mt-4 space-y-2">
            {staff.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                    selectedId === s.id
                      ? 'border-brand bg-accent-subtle'
                      : 'border-line bg-surface hover:bg-paper'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">@{s.username}</p>
                      <p className="text-sm text-ink-muted">{s.email}</p>
                    </div>
                    <Chip tone={s.role === 'admin' ? 'active' : 'neutral'}>
                      {roleLabel(s.role)}
                    </Chip>
                  </div>
                  {s.role === 'moderator' ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      {s.permissions.length} privilege
                      {s.permissions.length === 1 ? '' : 's'}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-ink-muted">All privileges</p>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-8">
          {canCreate ? (
            <form
              className="space-y-4 rounded-lg border border-line bg-surface p-5"
              onSubmit={(e) => void onCreate(e)}
            >
              <h2 className="text-lg font-semibold text-ink">Create staff</h2>
              <Input label="Username" name="username" required minLength={3} />
              <Input label="Email" name="email" type="email" required />
              <Input
                label="Temporary password"
                name="password"
                type="password"
                required
                minLength={10}
                helperText="Min 10 characters. Share securely; they can reset later."
              />
              <Select
                label="Role"
                name="role"
                defaultValue="moderator"
                options={[
                  { value: 'moderator', label: 'Moderator (limited privileges)' },
                  { value: 'admin', label: 'Admin (full access)' },
                ]}
              />
              <p className="text-sm text-ink-muted">
                For moderators, tick privileges in the matrix below before
                creating (or edit after).
              </p>
              <Button type="submit" loading={creating}>
                Create staff account
              </Button>
            </form>
          ) : null}

          <div className="rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ink">
                Privilege matrix
                {selected ? ` · @${selected.username}` : ''}
              </h2>
              {canManage && selected?.role === 'moderator' ? (
                <Button type="button" onClick={saveGrants}>
                  Save privileges
                </Button>
              ) : null}
            </div>
            {!selected ? (
              <p className="mt-3 text-sm text-ink-muted">
                Select a staff member to review privileges. New moderators use
                the ticks below as their starting set.
              </p>
            ) : selected.role === 'admin' ? (
              <p className="mt-3 text-sm text-ink-muted">
                Full admins inherit every privilege automatically.
              </p>
            ) : null}

            <div className="mt-4 space-y-6">
              {byCategory.map(([category, items]) => (
                <div key={category}>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                    {CATEGORY_LABELS[category] ?? category}
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {items.map((p) => (
                      <li key={p.code}>
                        <label className="flex cursor-pointer gap-3 rounded-md border border-line bg-paper/50 px-3 py-2">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={
                              selected?.role === 'admin'
                                ? true
                                : draftGrants.includes(p.code)
                            }
                            disabled={
                              selected?.role === 'admin' ||
                              (selected !== null &&
                                selected.role === 'moderator' &&
                                !canManage) ||
                              (selected === null && !canCreate)
                            }
                            onChange={() => toggleGrant(p.code)}
                          />
                          <span>
                            <span className="block text-sm font-medium text-ink">
                              {p.name}
                            </span>
                            <span className="block text-xs text-ink-muted">
                              {p.description}
                            </span>
                            <span className="mt-0.5 block font-mono text-[10px] text-ink-subtle">
                              {p.code}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
      {confirmDialog}
    </AppShell>
  )
}
