import { useMemo, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Chip } from '../../components/ui/Chip'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { DUMMY_ADMIN_USERS } from '../../data/dummy'
import { USE_DUMMY_DATA } from '../../lib/config'
import { roleLabel } from '../../lib/roles'

export function AdminUsersPage() {
  const users = USE_DUMMY_DATA ? DUMMY_ADMIN_USERS : []
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const query = q.trim().toLowerCase()
      const matchesQ =
        !query ||
        u.username.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query)
      const matchesRole = !role || u.role === role
      return matchesQ && matchesRole
    })
  }, [users, q, role])

  return (
    <AppShell>
      <PageHeader
        title="Users"
        description="Dense, scannable list — search and filter without hunting."
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Input
          label="Search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Username or email"
        />
        <Select
          label="Role"
          name="role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          options={[
            { value: '', label: 'All roles' },
            { value: 'student', label: 'Student' },
            { value: 'parent', label: 'Parent' },
            { value: 'company', label: 'Company' },
            { value: 'admin', label: 'Admin' },
          ]}
        />
      </div>

      <div className="mt-8 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-medium text-ink">{u.username}</td>
                <td className="px-4 py-3 text-ink-muted">{u.email}</td>
                <td className="px-4 py-3 text-ink-muted">{roleLabel(u.role)}</td>
                <td className="px-4 py-3">
                  <Chip tone={u.status === 'active' ? 'success' : 'danger'}>
                    {u.status === 'active' ? 'Active' : 'Suspended'}
                  </Chip>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  )
}
