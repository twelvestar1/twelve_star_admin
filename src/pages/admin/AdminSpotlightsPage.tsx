import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowSquareOutIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import {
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
import { Switch } from '../../components/ui/Switch'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import {
  PROFILE_IMAGE_ACCEPT,
  previewUrlForFile,
  revokePreviewUrl,
  validateProfileImage,
} from '../../lib/localFiles'
import { uploadAdminImage } from '../../lib/media'
import { usePaginatedList } from '../../lib/usePaginatedList'

type Spotlight = {
  id: string
  title: string
  description: string
  imageUrl: string
  linkUrl: string | null
  active: boolean
  sortOrder: number
  audience: 'student' | 'all'
  startsAt?: string | null
  endsAt?: string | null
}

type SpotlightForm = {
  title: string
  description: string
  imageUrl: string
  linkUrl: string
  active: boolean
  sortOrder: number
  audience: 'student' | 'all'
}

const emptyForm: SpotlightForm = {
  title: '',
  description: '',
  imageUrl: '',
  linkUrl: '',
  active: true,
  sortOrder: 0,
  audience: 'student',
}

export function AdminSpotlightsPage() {
  const { ask, dialog } = useConfirmDialog()
  const list = usePaginatedList<Spotlight>({
    queryKey: ['admin', 'spotlights'],
    endpoint: '/admin/spotlights',
    itemsKey: 'spotlights',
    filterKeys: ['active', 'audience'],
  })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [pendingImage, setPendingImage] = useState<File | null>(null)
  const [pendingPreview, setPendingPreview] = useState<string | null>(null)
  const pendingPreviewRef = useRef<string | null>(null)
  pendingPreviewRef.current = pendingPreview

  const load = list.refresh

  useEffect(() => {
    return () => revokePreviewUrl(pendingPreviewRef.current)
  }, [])

  function clearPendingImage() {
    revokePreviewUrl(pendingPreview)
    setPendingImage(null)
    setPendingPreview(null)
  }

  function startCreate() {
    setEditingId(null)
    setForm(emptyForm)
    clearPendingImage()
    setDrawerOpen(true)
  }

  function startEdit(row: Spotlight) {
    setEditingId(row.id)
    setForm({
      title: row.title,
      description: row.description,
      imageUrl: row.imageUrl,
      linkUrl: row.linkUrl ?? '',
      active: row.active,
      sortOrder: row.sortOrder,
      audience: row.audience,
    })
    clearPendingImage()
    setDrawerOpen(true)
  }

  function closeDrawer() {
    setDrawerOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    clearPendingImage()
  }

  function onPickImage(file: File | null) {
    if (!file) return
    const problem = validateProfileImage(file)
    if (problem) {
      toast.error(problem)
      return
    }
    clearPendingImage()
    setPendingImage(file)
    setPendingPreview(previewUrlForFile(file))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || (!form.imageUrl.trim() && !pendingImage)) {
      toast.error('Title and image are required.')
      return
    }
    setSaving(true)
    try {
      let imageUrl = form.imageUrl.trim()
      if (pendingImage) {
        imageUrl = await uploadAdminImage(pendingImage, 'spotlights')
        setForm((f) => ({ ...f, imageUrl }))
        clearPendingImage()
      }
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        imageUrl,
        linkUrl: form.linkUrl.trim() || null,
        active: form.active,
        sortOrder: Number(form.sortOrder) || 0,
        audience: form.audience,
      }
      if (editingId) {
        await api(`/admin/spotlights/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        toast.success('Spotlight updated.')
      } else {
        await api('/admin/spotlights', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        toast.success('Spotlight created.')
      }
      closeDrawer()
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  function requestDelete(row: Spotlight) {
    ask({
      title: 'Delete spotlight?',
      description: `Remove “${row.title}” from the student dashboard feed.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/spotlights/${row.id}`, { method: 'DELETE' })
          toast.success('Deleted.')
          if (editingId === row.id) closeDrawer()
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not delete.',
          )
        }
      },
    })
  }

  const columns: Column<Spotlight>[] = [
    {
      key: 'spotlight',
      header: 'Spotlight',
      className: 'min-w-[18rem]',
      cell: (row) => (
        <div className="flex items-start gap-3">
          <img
            src={row.imageUrl}
            alt=""
            loading="lazy"
            className="h-12 w-10 shrink-0 rounded-md border border-line object-cover"
          />
          <div className="min-w-0">
            <p className="font-semibold text-ink">{row.title}</p>
            <ExpandableText
              text={row.description || null}
              className="text-xs"
            />
          </div>
        </div>
      ),
    },
    {
      key: 'audience',
      header: 'Audience',
      cell: (row) => (
        <span className="text-ink-muted">
          {row.audience === 'all' ? 'Everyone' : 'Students'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => (
        <Chip tone={row.active ? 'success' : 'neutral'}>
          {row.active ? 'Active' : 'Off'}
        </Chip>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      hideBelow: 'lg',
      className: 'whitespace-nowrap',
      cell: (row) =>
        row.startsAt || row.endsAt ? (
          <span className="text-ink-muted">
            {formatDate(row.startsAt)} → {formatDate(row.endsAt)}
          </span>
        ) : (
          <span className="text-ink-subtle">Always on</span>
        ),
    },
    {
      key: 'order',
      header: 'Order',
      className: 'text-right tabular-nums',
      cell: (row) => <span className="text-ink-muted">{row.sortOrder}</span>,
    },
    {
      key: 'link',
      header: 'Link',
      hideBelow: 'md',
      cell: (row) =>
        row.linkUrl ? (
          <span className="block max-w-[12rem] truncate text-xs text-brand">
            {row.linkUrl}
          </span>
        ) : (
          <span className="text-xs text-ink-subtle">—</span>
        ),
    },
  ]

  return (
    <>
      {dialog}
      <PageHeader
        title="Spotlights"
        description="Promoted books, tips, and useful links on the student home feed."
      />

      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => row.id}
        itemLabel="spotlights"
        searchPlaceholder="Search title or description"
        emptyMessage="None yet — create one to appear on the student home."
        filters={
          <>
            <FilterSelect
              label="Status"
              value={list.filters.active}
              onChange={(v) => list.setFilter('active', v)}
              options={[
                { value: '', label: 'All' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Off' },
              ]}
            />
            <FilterSelect
              label="Audience"
              value={list.filters.audience}
              onChange={(v) => list.setFilter('audience', v)}
              options={[
                { value: '', label: 'All audiences' },
                { value: 'student', label: 'Students' },
                { value: 'all', label: 'Everyone' },
              ]}
            />
          </>
        }
        toolbarActions={
          <Button
            type="button"
            className="!min-h-10 !px-4 !text-sm"
            onClick={startCreate}
          >
            <PlusIcon className="h-4 w-4" weight="bold" />
            New spotlight
          </Button>
        }
        actions={(row) => [
          {
            label: 'Edit',
            icon: <PencilSimpleIcon weight="bold" />,
            onSelect: () => startEdit(row),
          },
          {
            label: 'Open link',
            icon: <ArrowSquareOutIcon weight="bold" />,
            href: row.linkUrl && /^https?:\/\//i.test(row.linkUrl) ? row.linkUrl : undefined,
            hidden: !row.linkUrl || !/^https?:\/\//i.test(row.linkUrl),
          },
          {
            label: 'Delete',
            icon: <TrashIcon weight="bold" />,
            tone: 'danger',
            onSelect: () => requestDelete(row),
          },
        ]}
      />

      <SlideOver
        open={drawerOpen}
        onClose={closeDrawer}
        size="md"
        eyebrow="Spotlight"
        title={editingId ? 'Edit spotlight' : 'Create spotlight'}
        description="Promoted books, tips, and links featured on the dashboard."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closeDrawer}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="admin-spotlight-form"
              loading={saving}
            >
              {editingId ? 'Save changes' : 'Create spotlight'}
            </Button>
          </>
        }
      >
        <form
          id="admin-spotlight-form"
          className="space-y-4"
          onSubmit={(e) => void onSubmit(e)}
        >
          <Input
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink">Description</span>
            <textarea
              className="min-h-24 w-full rounded-md border border-line bg-surface px-3 py-2 text-base text-ink"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
            />
          </label>
          <div className="space-y-2">
            <Input
              label="Image URL"
              required={!pendingImage}
              value={pendingImage ? '' : form.imageUrl}
              onChange={(e) => {
                clearPendingImage()
                setForm((f) => ({ ...f, imageUrl: e.target.value }))
              }}
              helperText="Choose a file below or paste a URL. The file uploads when you save."
            />
            <input
              type="file"
              accept={PROFILE_IMAGE_ACCEPT}
              className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-md file:border-0 file:bg-accent-subtle file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand"
              onChange={(e) => onPickImage(e.target.files?.[0] ?? null)}
            />
            {pendingPreview || form.imageUrl ? (
              <img
                src={pendingPreview || form.imageUrl}
                alt=""
                className="mt-2 h-36 w-full rounded-lg border border-line object-cover"
              />
            ) : null}
          </div>
          <Input
            label="Optional link"
            value={form.linkUrl}
            onChange={(e) =>
              setForm((f) => ({ ...f, linkUrl: e.target.value }))
            }
            helperText="External book link or in-app path."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Audience"
              value={form.audience}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  audience: e.target.value as 'student' | 'all',
                }))
              }
              options={[
                { value: 'student', label: 'Students' },
                { value: 'all', label: 'All roles' },
              ]}
            />
            <Input
              label="Sort order"
              type="number"
              value={String(form.sortOrder)}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  sortOrder: Number(e.target.value) || 0,
                }))
              }
            />
          </div>
          <Switch
            checked={form.active}
            onChange={(checked) =>
              setForm((f) => ({ ...f, active: checked }))
            }
            label="Active on dashboard"
          />
        </form>
      </SlideOver>
    </>
  )
}
