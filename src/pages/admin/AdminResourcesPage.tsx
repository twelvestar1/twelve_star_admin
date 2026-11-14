import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

type ResourceRow = {
  id: string
  title: string
  type: string
  access: string
  category: string
  published: boolean
}

type MentorRow = {
  id: string
  name: string
  field: string
  published: boolean
}

export function AdminResourcesPage() {
  const [resources, setResources] = useState<ResourceRow[]>([])
  const [mentors, setMentors] = useState<MentorRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const { ask, dialog: confirmDialog } = useConfirmDialog()

  const load = useCallback(async () => {
    try {
      const [r, m] = await Promise.all([
        api<{ resources: ResourceRow[] }>('/admin/resources'),
        api<{ mentors: MentorRow[] }>('/admin/mentors'),
      ])
      setResources(r.resources)
      setMentors(m.mentors)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load resources or mentors.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function toggleResource(row: ResourceRow) {
    const next = !row.published
    ask({
      title: next ? `Publish “${row.title}”?` : `Unpublish “${row.title}”?`,
      description: next
        ? 'This resource will become visible in the library.'
        : 'This resource will be hidden from the library.',
      confirmLabel: next ? 'Publish' : 'Unpublish',
      tone: next ? 'primary' : 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/resources/${row.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ published: next }),
          })
          toast.success({
            title: next ? 'Resource published' : 'Resource unpublished',
            message: row.title,
          })
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError ? err.message : 'Update failed'
          setError(message)
          toast.error(message)
        }
      },
    })
  }

  function toggleMentor(row: MentorRow) {
    const next = !row.published
    ask({
      title: next ? `Publish ${row.name}?` : `Unpublish ${row.name}?`,
      description: next
        ? 'This mentor will appear in the gallery.'
        : 'This mentor will be hidden from the gallery.',
      confirmLabel: next ? 'Publish' : 'Unpublish',
      tone: next ? 'primary' : 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/mentors/${row.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ published: next }),
          })
          toast.success({
            title: next ? 'Mentor published' : 'Mentor unpublished',
            message: row.name,
          })
          await load()
        } catch (err) {
          const message =
            err instanceof ApiError ? err.message : 'Update failed'
          setError(message)
          toast.error(message)
        }
      },
    })
  }

  return (
    <AppShell>
      <PageHeader
        title="Resources & mentors"
        description="Publish free and premium library items, and manage the mentor gallery."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink">Resources</h2>
        <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Access</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {resources.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">
                    {r.title}
                    <p className="text-ink-muted">{r.category}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{r.type}</td>
                  <td className="px-4 py-3 text-ink-muted">{r.access}</td>
                  <td className="px-4 py-3">
                    <Chip tone={r.published ? 'success' : 'neutral'}>
                      {r.published ? 'Published' : 'Draft'}
                    </Chip>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      variant="secondary"
                      className="!min-h-9 !px-3 !text-sm"
                      onClick={() => toggleResource(r)}
                    >
                      {r.published ? 'Unpublish' : 'Publish'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-ink">Mentors</h2>
        <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Field</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {mentors.map((m) => (
                <tr key={m.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">{m.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{m.field}</td>
                  <td className="px-4 py-3">
                    <Chip tone={m.published ? 'success' : 'neutral'}>
                      {m.published ? 'Published' : 'Draft'}
                    </Chip>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      variant="secondary"
                      className="!min-h-9 !px-3 !text-sm"
                      onClick={() => toggleMentor(m)}
                    >
                      {m.published ? 'Unpublish' : 'Publish'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {confirmDialog}
    </AppShell>
  )
}
