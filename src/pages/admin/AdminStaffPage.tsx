import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EyeIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react'
import { Alert } from '../../components/ui/Alert'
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
import { Select } from '../../components/ui/Select'
import { SlideOver } from '../../components/ui/SlideOver'
import { toast } from '../../components/ui/Toast'
import { useAuth } from '../../lib/auth'
import { ApiError, api } from '../../lib/api'
import { roleLabel } from '../../lib/roles'
import { usePaginatedList } from '../../lib/usePaginatedList'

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

type PanelMode = 'closed' | 'create' | 'edit'

export function AdminStaffPage() {
  const { user, can } = useAuth()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const staff = usePaginatedList<StaffRow>({
    queryKey: ['admin', 'staff'],
    endpoint: '/admin/staff',
    itemsKey: 'staff',
    filterKeys: ['role'],
  })
  const permissionsQuery = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: () => api<{ permissions: Permission[] }>('/admin/permissions'),
    staleTime: 5 * 60_000,
  })
  const permissions = useMemo(
    () => permissionsQuery.data?.permissions ?? [],
    [permissionsQuery.data],
  )
  const [error, setError] = useState<string | null>(null)
  const [panel, setPanel] = useState<PanelMode>('closed')
  const [createStep, setCreateStep] = useState<1 | 2>(1)
  const [selected, setSelected] = useState<StaffRow | null>(null)
  const [draftGrants, setDraftGrants] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const [createRole, setCreateRole] = useState<'admin' | 'moderator'>(
    'moderator',
  )
  const [createForm, setCreateForm] = useState({
    username: '',
    email: '',
    password: '',
  })
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string
    email?: string
    password?: string
  }>({})

  const canCreate = can('staff.create') && user?.role === 'admin'
  const canManage = can('staff.manage_permissions') && user?.role === 'admin'

  function validateCreateStep1() {
    const next: typeof fieldErrors = {}
    const username = createForm.username.trim()
    const email = createForm.email.trim()
    const password = createForm.password

    if (!username) next.username = 'Username is required.'
    else if (username.length < 3)
      next.username = 'Username must be at least 3 characters.'

    if (!email) next.email = 'Email is required.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next.email = 'Enter a valid email address.'

    if (!password) next.password = 'Temporary password is required.'
    else if (password.length < 6)
      next.password = `Password needs at least 6 characters (you have ${password.length}).`

    setFieldErrors(next)
    return Object.keys(next).length === 0
  }

  const load = staff.refresh

  useEffect(() => {
    if (panel === 'edit' && selected?.role === 'moderator') {
      setDraftGrants(selected.permissions)
    }
  }, [panel, selected])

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

  function openCreate() {
    setPanel('create')
    setCreateStep(1)
    setCreateRole('moderator')
    setCreateForm({ username: '', email: '', password: '' })
    setFieldErrors({})
    setDraftGrants([])
    setSelected(null)
  }

  function openEdit(row: StaffRow) {
    setPanel('edit')
    setSelected(row)
    setCreateStep(1)
    setDraftGrants(row.role === 'moderator' ? row.permissions : [])
  }

  const closePanel = useCallback(() => {
    setPanel('closed')
    setSelected(null)
    setCreateStep(1)
    setFieldErrors({})
  }, [])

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
          toast.success({
            title: 'Privileges saved',
            message: `@${selected.username} now has ${draftGrants.length} privilege${draftGrants.length === 1 ? '' : 's'}.`,
          })
          await load()
          closePanel()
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

  function createStaff() {
    const { username, email, password } = createForm
    ask({
      title: `Create ${createRole} account?`,
      description: (
        <>
          <strong>{username}</strong> ({email}) will sign in to the admin
          console
          {createRole === 'moderator'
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
              role: createRole,
              permissions: createRole === 'moderator' ? draftGrants : [],
            }),
          })
          toast.success({
            title: 'Staff created',
            message: `@${username} was emailed an invite link to the admin login.`,
          })
          await load()
          closePanel()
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

  function PrivilegePicker({
    disabled,
    lockedAll,
  }: {
    disabled?: boolean
    lockedAll?: boolean
  }) {
    return (
      <div className="max-h-[28rem] space-y-5 overflow-y-auto pr-1">
        {byCategory.map(([category, items]) => (
          <div key={category}>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
              {CATEGORY_LABELS[category] ?? category}
            </h3>
            <ul className="mt-2 space-y-2">
              {items.map((p) => (
                <li key={p.code}>
                  <label className="flex cursor-pointer gap-3 rounded-md border border-line bg-paper/50 px-3 py-2 transition-colors hover:border-brand/30">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={lockedAll ? true : draftGrants.includes(p.code)}
                      disabled={disabled || lockedAll}
                      onChange={() => toggleGrant(p.code)}
                    />
                    <span>
                      <span className="block text-sm font-medium text-ink">
                        {p.name}
                      </span>
                      <span className="block text-xs text-ink-muted">
                        {p.description}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    )
  }

  const permissionNames = new Map(permissions.map((p) => [p.code, p.name]))

  const columns: Column<StaffRow>[] = [
    {
      key: 'user',
      header: 'Staff member',
      cell: (s) => <CellStack primary={`@${s.username}`} secondary={s.email} />,
    },
    {
      key: 'role',
      header: 'Role',
      cell: (s) => (
        <Chip tone={s.role === 'admin' ? 'active' : 'neutral'}>
          {roleLabel(s.role)}
        </Chip>
      ),
    },
    {
      key: 'privileges',
      header: 'Privileges',
      cell: (s) =>
        s.role === 'admin' ? (
          <span className="text-ink-muted">All privileges</span>
        ) : s.permissions.length === 0 ? (
          <span className="text-ink-subtle">None granted</span>
        ) : (
          <ExpandableText
            text={`${s.permissions.length} granted: ${s.permissions
              .map((code) => permissionNames.get(code) ?? code)
              .join(', ')}`}
          />
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (s) => (
        <Chip tone={s.status === 'active' ? 'success' : 'danger'}>
          {s.status}
        </Chip>
      ),
    },
    {
      key: 'created',
      header: 'Added',
      className: 'whitespace-nowrap',
      hideBelow: 'md',
      cell: (s) => <span className="text-ink-muted">{formatDate(s.createdAt)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="Staff & privileges"
        description="Create admins and moderators. Moderators only see and do what you grant."
        actions={
          canCreate ? (
            <Button type="button" onClick={openCreate}>
              <PlusIcon className="h-5 w-5" weight="bold" />
              Add new staff
            </Button>
          ) : null
        }
      />

      {error ? (
        <Alert variant="danger" title="Something went wrong" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <DataTable
        list={staff}
        columns={columns}
        rowKey={(s) => s.id}
        itemLabel="staff"
        searchPlaceholder="Search username or email"
        emptyMessage={`No staff accounts yet.${canCreate ? ' Use “Add new staff” to create one.' : ''}`}
        filters={
          <FilterSelect
            label="Role"
            value={staff.filters.role}
            onChange={(v) => staff.setFilter('role', v)}
            options={[
              { value: '', label: 'All roles' },
              { value: 'admin', label: 'Admin' },
              { value: 'moderator', label: 'Moderator' },
            ]}
          />
        }
        actions={(s) => [
          {
            label: s.role === 'admin' ? 'View access' : 'Edit privileges',
            icon:
              s.role === 'admin' ? (
                <EyeIcon weight="bold" />
              ) : (
                <PencilSimpleIcon weight="bold" />
              ),
            disabled: !canManage && s.role === 'moderator',
            onSelect: () => openEdit(s),
          },
        ]}
      />

      <SlideOver
        open={panel !== 'closed'}
        onClose={closePanel}
        size="xl"
        eyebrow={panel === 'create' ? 'Add staff' : 'Edit staff'}
        title={
          panel === 'create'
            ? createStep === 1
              ? 'Staff details'
              : 'Privileges'
            : selected
              ? `@${selected.username}`
              : 'Staff'
        }
        bodyClassName="flex flex-col overflow-hidden p-0"
        footerClassName={
          panel === 'create' ? 'justify-between' : 'justify-end'
        }
        footer={
          panel === 'create' ? (
            createStep === 1 ? (
              <>
                <Button type="button" variant="tertiary" onClick={closePanel}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (!validateCreateStep1()) {
                      const msg =
                        createForm.password.length > 0 &&
                        createForm.password.length < 6
                          ? `Password needs at least 6 characters (you have ${createForm.password.length}).`
                          : 'Fix the highlighted fields before continuing.'
                      toast.warning(msg)
                      return
                    }
                    setCreateStep(2)
                  }}
                >
                  Next · Privileges
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setCreateStep(1)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  loading={creating}
                  onClick={createStaff}
                >
                  Create staff account
                </Button>
              </>
            )
          ) : (
            <>
              <Button type="button" variant="tertiary" onClick={closePanel}>
                Close
              </Button>
              {canManage && selected?.role === 'moderator' ? (
                <Button type="button" onClick={saveGrants}>
                  Save privileges
                </Button>
              ) : null}
            </>
          )
        }
      >
        {panel === 'create' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex gap-2 border-b border-line px-5 py-3">
              <Chip tone={createStep === 1 ? 'active' : 'neutral'}>
                1 · Account
              </Chip>
              <Chip tone={createStep === 2 ? 'active' : 'neutral'}>
                2 · Privileges
              </Chip>
            </div>

            <div className="grid flex-1 gap-0 overflow-hidden lg:grid-cols-2">
              <div
                className={`space-y-4 overflow-y-auto p-5 ${
                  createStep === 1 ? 'block' : 'hidden lg:block'
                }`}
              >
                <p className="text-sm text-ink-muted">
                  Enter login details. Next, choose what this person can do.
                </p>
                <Input
                  label="Username"
                  name="username"
                  required
                  minLength={3}
                  value={createForm.username}
                  error={fieldErrors.username}
                  onChange={(e) => {
                    setCreateForm((f) => ({
                      ...f,
                      username: e.target.value,
                    }))
                    setFieldErrors((err) => ({
                      ...err,
                      username: undefined,
                    }))
                  }}
                />
                <Input
                  label="Email"
                  name="email"
                  type="email"
                  required
                  value={createForm.email}
                  error={fieldErrors.email}
                  onChange={(e) => {
                    setCreateForm((f) => ({ ...f, email: e.target.value }))
                    setFieldErrors((err) => ({
                      ...err,
                      email: undefined,
                    }))
                  }}
                />
                <Input
                  label="Temporary password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  helperText={
                    createForm.password.length > 0 &&
                    createForm.password.length < 6
                      ? `${createForm.password.length}/6 characters — keep typing.`
                      : 'Min 6 characters. Temporary only — staff should change it after first login.'
                  }
                  error={fieldErrors.password}
                  value={createForm.password}
                  onChange={(e) => {
                    setCreateForm((f) => ({
                      ...f,
                      password: e.target.value,
                    }))
                    setFieldErrors((err) => ({
                      ...err,
                      password: undefined,
                    }))
                  }}
                />
                <Select
                  label="Role"
                  name="role"
                  value={createRole}
                  onChange={(e) =>
                    setCreateRole(e.target.value as 'admin' | 'moderator')
                  }
                  options={[
                    {
                      value: 'moderator',
                      label: 'Moderator (limited privileges)',
                    },
                    { value: 'admin', label: 'Admin (full access)' },
                  ]}
                />
              </div>

              <div
                className={`border-l border-line bg-paper/40 p-5 ${
                  createStep === 2 ? 'block' : 'hidden lg:block'
                }`}
              >
                {createRole === 'admin' ? (
                  <p className="text-sm text-ink-muted">
                    Full admins inherit every privilege automatically. You can
                    skip selecting boxes.
                  </p>
                ) : (
                  <>
                    <p className="mb-4 text-sm text-ink-muted">
                      Tick the privileges this moderator needs. You can change
                      them later.
                    </p>
                    <PrivilegePicker />
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="space-y-2 border-b border-line px-5 py-4 text-sm">
              <p>
                <span className="text-ink-muted">Email · </span>
                {selected?.email}
              </p>
              <p>
                <span className="text-ink-muted">Role · </span>
                {selected ? roleLabel(selected.role) : '—'}
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {selected?.role === 'admin' ? (
                <p className="text-sm text-ink-muted">
                  Full admins inherit every privilege automatically.
                </p>
              ) : (
                <PrivilegePicker disabled={!canManage} />
              )}
            </div>
          </div>
        )}
      </SlideOver>

      {confirmDialog}
    </>
  )
}
