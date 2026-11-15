import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { ApiError, api, getApiBaseUrl } from '../../lib/api'
import { getAccessToken } from '../../lib/sessionToken'

type AuditEntry = {
  id: string
  action: string
  targetType: string
  targetId: string | null
  reason: string | null
  createdAt: string
  actorUsername: string | null
  actorEmail: string | null
}

async function downloadCsv(type: string) {
  const token = getAccessToken()
  const res = await fetch(`${getApiBaseUrl()}/admin/reports/${type}.csv`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || res.statusText)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${type}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function AdminAuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api<{ entries: AuditEntry[] }>(
        '/admin/audit-log?limit=200',
      )
      setEntries(res.entries)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load audit log.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function onExport(type: string) {
    setExporting(type)
    try {
      await downloadCsv(type)
      toast.success(`Downloaded ${type} CSV.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setExporting(null)
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Audit & reports"
        description="Staff actions are recorded here. Export CSV snapshots for users, subscriptions, and leads."
        actions={
          <div className="flex flex-wrap gap-2">
            {(['users', 'subscriptions', 'leads'] as const).map((type) => (
              <Button
                key={type}
                type="button"
                variant="secondary"
                disabled={exporting !== null}
                onClick={() => void onExport(type)}
              >
                {exporting === type ? 'Exporting…' : `CSV · ${type}`}
              </Button>
            ))}
          </div>
        }
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-8 text-ink-muted">Loading audit log…</p>
      ) : entries.length === 0 ? (
        <p className="mt-8 text-ink-muted">No audit events yet.</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Reason</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-4 py-3 text-ink-muted">
                    {new Date(e.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">
                      {e.actorUsername ? `@${e.actorUsername}` : '—'}
                    </p>
                    {e.actorEmail ? (
                      <p className="break-all text-xs text-ink-muted">
                        {e.actorEmail}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-medium text-ink">{e.action}</td>
                  <td className="px-4 py-3 text-ink-muted">
                    {e.targetType}
                    {e.targetId ? (
                      <span className="block break-all text-xs">{e.targetId}</span>
                    ) : null}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-ink-muted">
                    {e.reason || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  )
}
