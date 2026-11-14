import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

type ProjectRow = {
  id: string
  title: string
  field: string
  status: string
  isPaid: boolean
  currency: string | null
  deadline: string | null
  companyId: string
  companyName: string
  companyUsername: string
  updatedAt: string
}

function statusTone(status: string) {
  switch (status) {
    case 'published':
      return 'success' as const
    case 'draft':
    case 'pending_review':
      return 'waiting' as const
    case 'hidden':
    case 'removed':
      return 'danger' as const
    default:
      return 'neutral' as const
  }
}

export function AdminProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [q, setQ] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { ask, dialog: confirmDialog } = useConfirmDialog()

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.set('status', statusFilter)
      if (q.trim()) params.set('q', q.trim())
      const qs = params.toString()
      const res = await api<{ projects: ProjectRow[] }>(
        `/admin/projects${qs ? `?${qs}` : ''}`,
      )
      setProjects(res.projects)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load projects.',
      )
    }
  }, [statusFilter, q])

  useEffect(() => {
    void load()
  }, [load])

  function setStatus(project: ProjectRow, status: string, label: string) {
    ask({
      title: `${label} “${project.title}”?`,
      description: `Company: ${project.companyName}. Status will become ${status}.`,
      confirmLabel: label,
      tone: status === 'published' ? 'primary' : 'danger',
      reason: {
        label: 'Reason',
        placeholder: 'Optional note for the audit log',
      },
      onConfirm: async (reason) => {
        try {
          await api(`/admin/projects/${project.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              status,
              reason: reason || undefined,
            }),
          })
          toast.success(`Project marked as ${status}.`)
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not update project.',
          )
        }
      },
    })
  }

  return (
    <AppShell>
      <PageHeader
        title="Projects"
        description="Review and manage all company projects across the platform."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-[12rem] flex-1">
          <Input
            label="Search"
            hideLabel
            placeholder="Title, company, or field"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'published', label: 'Published' },
            { value: 'draft', label: 'Draft' },
            { value: 'pending_review', label: 'Pending review' },
            { value: 'hidden', label: 'Hidden' },
            { value: 'removed', label: 'Removed' },
          ]}
        />
        <Button type="button" variant="secondary" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Pay</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {projects.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-ink-muted"
                >
                  No projects match these filters.
                </td>
              </tr>
            ) : (
              projects.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{p.title}</p>
                    <p className="text-xs text-ink-muted">
                      {p.field}
                      {p.deadline
                        ? ` · Due ${new Date(p.deadline).toLocaleDateString()}`
                        : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/companies/${p.companyId}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {p.companyName}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      @{p.companyUsername}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {p.isPaid ? `Paid (${p.currency ?? 'USD'})` : 'Unpaid'}
                  </td>
                  <td className="px-4 py-3">
                    <Chip tone={statusTone(p.status)}>{p.status}</Chip>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {p.status !== 'published' ? (
                        <Button
                          type="button"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() =>
                            setStatus(p, 'published', 'Publish')
                          }
                        >
                          Publish
                        </Button>
                      ) : null}
                      {p.status === 'published' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() => setStatus(p, 'hidden', 'Hide')}
                        >
                          Hide
                        </Button>
                      ) : null}
                      {p.status !== 'removed' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() => setStatus(p, 'removed', 'Remove')}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {confirmDialog}
    </AppShell>
  )
}
