import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

type Lead = {
  id: string
  kind: string
  email: string
  fullName: string | null
  username: string | null
  userId: string | null
  message: string | null
  resourceTitle: string | null
  status: string
  staffNotes: string | null
  createdAt: string
}

function kindLabel(kind: string) {
  switch (kind) {
    case 'coaching':
      return '1:1 coaching'
    case 'mentorship':
      return 'Mentorship'
    case 'paid_info':
      return 'Paid info'
    default:
      return kind
  }
}

export function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('pending')
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (kind) params.set('kind', kind)
      if (status) params.set('status', status)
      const qs = params.toString()
      const res = await api<{ requests: Lead[] }>(
        `/admin/interest-requests${qs ? `?${qs}` : ''}`,
      )
      setLeads(res.requests)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load leads.',
      )
    }
  }, [kind, status])

  useEffect(() => {
    void load()
  }, [load])

  async function mark(
    lead: Lead,
    next: 'contacted' | 'closed' | 'pending',
  ) {
    setBusyId(lead.id)
    try {
      await api(`/admin/interest-requests/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      })
      toast.success(`Marked as ${next}.`)
      await load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not update lead.',
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Coaching & leads"
        description="One-on-one coaching and mentorship requests. Follow up by email outside the platform."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Select
          label="Type"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          options={[
            { value: '', label: 'All types' },
            { value: 'coaching', label: '1:1 coaching' },
            { value: 'mentorship', label: 'Mentorship' },
            { value: 'paid_info', label: 'Paid info' },
          ]}
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'contacted', label: 'Contacted' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
        <div className="flex items-end">
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      <ul className="mt-6 space-y-4">
        {leads.length === 0 ? (
          <li className="rounded-lg border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-ink-muted">
            No leads match these filters.
          </li>
        ) : (
          leads.map((lead) => (
            <li
              key={lead.id}
              className="rounded-lg border border-line bg-surface p-4 md:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip tone="neutral">{kindLabel(lead.kind)}</Chip>
                    <Chip
                      tone={
                        lead.status === 'pending'
                          ? 'waiting'
                          : lead.status === 'contacted'
                            ? 'active'
                            : 'success'
                      }
                    >
                      {lead.status}
                    </Chip>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-ink">
                    {lead.fullName ?? 'Unknown'}
                    {lead.username ? (
                      <span className="text-ink-muted">
                        {' '}
                        (@{lead.username})
                      </span>
                    ) : null}
                  </h3>
                  <p className="mt-1 break-all text-sm text-ink-muted">
                    <a
                      href={`mailto:${lead.email}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {lead.email}
                    </a>
                    {lead.resourceTitle
                      ? ` · Resource: ${lead.resourceTitle}`
                      : ''}
                  </p>
                  <time className="mt-1 block text-xs text-ink-subtle">
                    {new Date(lead.createdAt).toLocaleString()}
                  </time>
                </div>
                <div className="flex flex-wrap gap-2">
                  {lead.userId ? (
                    <Button
                      variant="tertiary"
                      className="!min-h-9 !px-3 !text-sm"
                      to={`/users/${lead.userId}`}
                    >
                      Profile
                    </Button>
                  ) : null}
                  {lead.status === 'pending' ? (
                    <Button
                      type="button"
                      className="!min-h-9 !px-3 !text-sm"
                      disabled={busyId === lead.id}
                      onClick={() => void mark(lead, 'contacted')}
                    >
                      Mark contacted
                    </Button>
                  ) : null}
                  {lead.status !== 'closed' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="!min-h-9 !px-3 !text-sm"
                      disabled={busyId === lead.id}
                      onClick={() => void mark(lead, 'closed')}
                    >
                      Close
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      className="!min-h-9 !px-3 !text-sm"
                      disabled={busyId === lead.id}
                      onClick={() => void mark(lead, 'pending')}
                    >
                      Reopen
                    </Button>
                  )}
                </div>
              </div>
              {lead.message ? (
                <pre className="mt-4 whitespace-pre-wrap rounded-md border border-line bg-paper/60 p-3 text-sm text-ink">
                  {lead.message}
                </pre>
              ) : null}
              <p className="mt-3 text-xs text-ink-muted">
                Follow up offline via email — no in-app scheduling.
              </p>
            </li>
          ))
        )}
      </ul>
    </AppShell>
  )
}
