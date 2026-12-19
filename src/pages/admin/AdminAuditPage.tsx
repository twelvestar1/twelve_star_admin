import { useState } from 'react'
import { CopyIcon, EyeIcon } from '@phosphor-icons/react'
import { Button } from '../../components/ui/Button'
import {
  CellStack,
  DataTable,
  ExpandableText,
  formatDate,
  type Column,
} from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { getApiBaseUrl } from '../../lib/api'
import { getAccessToken } from '../../lib/sessionToken'
import { usePaginatedList } from '../../lib/usePaginatedList'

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

function targetRoute(e: AuditEntry) {
  if (!e.targetId) return null
  if (e.targetType === 'user') return `/users/${e.targetId}`
  if (e.targetType === 'company') return `/companies/${e.targetId}`
  return null
}

export function AdminAuditPage() {
  const [exporting, setExporting] = useState<string | null>(null)
  const entries = usePaginatedList<AuditEntry>({
    queryKey: ['admin', 'audit-log'],
    endpoint: '/admin/audit-log',
    itemsKey: 'entries',
    defaultPageSize: 50,
  })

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

  const columns: Column<AuditEntry>[] = [
    {
      key: 'when',
      header: 'When',
      className: 'whitespace-nowrap',
      cell: (e) => (
        <span className="text-ink-muted">{formatDate(e.createdAt, true)}</span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      cell: (e) => (
        <CellStack
          primary={e.actorUsername ? `@${e.actorUsername}` : 'System'}
          secondary={e.actorEmail}
        />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      cell: (e) => (
        <span className="font-medium capitalize text-ink">
          {e.action.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'target',
      header: 'Target',
      cell: (e) => (
        <CellStack
          primary={<span className="capitalize">{e.targetType.replace(/_/g, ' ')}</span>}
          secondary={e.targetId}
        />
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      cell: (e) => <ExpandableText text={e.reason} />,
    },
  ]

  return (
    <>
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
                className="!min-h-10 !px-4 !text-sm"
                disabled={exporting !== null}
                onClick={() => void onExport(type)}
              >
                {exporting === type ? 'Exporting…' : `CSV · ${type}`}
              </Button>
            ))}
          </div>
        }
      />

      <DataTable
        list={entries}
        columns={columns}
        rowKey={(e) => e.id}
        itemLabel="events"
        searchPlaceholder="Search action, actor, reason or ID"
        emptyMessage="No audit events yet."
        actions={(e) => {
          const route = targetRoute(e)
          return [
            {
              label: 'View target',
              icon: <EyeIcon weight="bold" />,
              to: route ?? undefined,
              hidden: !route,
            },
            {
              label: 'Copy target ID',
              icon: <CopyIcon weight="bold" />,
              hidden: !e.targetId,
              onSelect: () => {
                void navigator.clipboard
                  .writeText(e.targetId ?? '')
                  .then(() => toast.success('Target ID copied.'))
              },
            },
          ]
        }}
      />
    </>
  )
}
