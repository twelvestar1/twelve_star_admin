import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowSquareOutIcon,
  EyeIcon,
  EyeSlashIcon,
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
import { Tabs, useUrlTab } from '../../components/ui/Tabs'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'
import { usePaginatedList } from '../../lib/usePaginatedList'
import {
  PROFILE_IMAGE_ACCEPT,
  previewUrlForFile,
  revokePreviewUrl,
  validateProfileImage,
} from '../../lib/localFiles'
import { uploadAdminImage } from '../../lib/media'

type ResourceRow = {
  id: string
  title: string
  type: string
  access: string
  category: string
  published: boolean
  description?: string
  urlOrKey?: string
  intro?: string | null
  coverUrl?: string | null
  coverRaw?: string | null
  tags?: string[]
  sortOrder?: number
  updatedAt?: string
}

type CareerGuideRow = {
  id: string
  title: string
  field: string
  published: boolean
  description?: string
  photoKey?: string | null
  photoUrl?: string | null
  linkUrl?: string | null
  sortOrder?: number
}

const CAREER_GUIDE_FIELDS = [
  'Technology/AI',
  'Medicine & Health',
  'Engineering',
  'Business & Finance',
  'Creative Arts & Media',
  'Law & Public Policy',
  'Education & Social Impact',
]

function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.replace(/^#/, '').trim())
    .filter(Boolean)
}

function TagPills({
  tags,
  onRemove,
}: {
  tags: string[]
  onRemove?: (tag: string) => void
}) {
  if (!tags.length) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full border border-brand/20 bg-accent-subtle px-2.5 py-0.5 text-xs font-semibold text-brand"
        >
          #{tag}
          {onRemove ? (
            <button
              type="button"
              className="text-brand/70 hover:text-danger"
              aria-label={`Remove ${tag}`}
              onClick={() => onRemove(tag)}
            >
              ×
            </button>
          ) : null}
        </span>
      ))}
    </div>
  )
}

function ImagePicker({
  label,
  value,
  pendingPreview,
  onPickFile,
  onChange,
  onClear,
}: {
  label: string
  value: string
  pendingPreview: string | null
  onPickFile: (file: File) => void
  onChange: (url: string) => void
  onClear: () => void
}) {
  const preview = pendingPreview || value

  function onFile(file: File | null) {
    if (!file) return
    const problem = validateProfileImage(file)
    if (problem) {
      toast.error(problem)
      return
    }
    onPickFile(file)
  }

  return (
    <div className="space-y-2 rounded-lg border border-line bg-paper/50 p-3">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="text-xs text-ink-muted">
        Optional. Choose a file or paste a public image URL. The file uploads
        when you save.
      </p>
      <div className="flex flex-wrap items-start gap-4">
        <div className="h-24 w-36 overflow-hidden rounded-md border border-dashed border-line bg-surface">
          {preview ? (
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-ink-subtle">
              No preview
            </div>
          )}
        </div>
        <div className="min-w-[14rem] flex-1 space-y-2">
          <input
            type="file"
            accept={PROFILE_IMAGE_ACCEPT}
            className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-md file:border-0 file:bg-accent-subtle file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
          <Input
            label="Or image URL"
            type="url"
            value={pendingPreview ? '' : value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://…"
            helperText="Leave blank for no image."
          />
          {preview ? (
            <Button
              type="button"
              variant="tertiary"
              className="!min-h-8 !px-2 !text-sm"
              onClick={onClear}
            >
              Clear image
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

const PUBLISHED_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'true', label: 'Published' },
  { value: 'false', label: 'Draft' },
]

const TABS = ['library', 'career-guide'] as const

function Thumb({
  src,
  fallback,
  className,
}: {
  src?: string | null
  fallback: string
  className: string
}) {
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-md border border-line bg-paper ${className}`}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-xs font-semibold text-brand">
          {fallback}
        </div>
      )}
    </div>
  )
}

export function AdminResourcesPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useUrlTab(TABS, 'library')
  const resources = usePaginatedList<ResourceRow>({
    queryKey: ['admin', 'resources'],
    endpoint: '/admin/resources',
    itemsKey: 'resources',
    filterKeys: ['access', 'published'],
    enabled: tab === 'library',
  })
  const guides = usePaginatedList<CareerGuideRow>({
    queryKey: ['admin', 'career-guides'],
    endpoint: '/admin/career-guides',
    itemsKey: 'careerGuides',
    filterKeys: ['field', 'published'],
    enabled: tab === 'career-guide',
  })
  const [editingResource, setEditingResource] = useState<ResourceRow | null>(
    null,
  )
  const [editingCareerGuide, setEditingCareerGuide] = useState<CareerGuideRow | null>(null)
  const [showResourceForm, setShowResourceForm] = useState(false)
  const [showCareerGuideForm, setShowCareerGuideForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [coverUrl, setCoverUrl] = useState('')
  const [pendingCover, setPendingCover] = useState<File | null>(null)
  const [pendingCoverPreview, setPendingCoverPreview] = useState<string | null>(
    null,
  )
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [resourcePublished, setResourcePublished] = useState(true)
  const [guidePhoto, setGuidePhoto] = useState('')
  const [pendingGuidePhoto, setPendingGuidePhoto] = useState<File | null>(null)
  const [pendingGuidePreview, setPendingGuidePreview] = useState<string | null>(
    null,
  )
  const [guidePublished, setGuidePublished] = useState(true)
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const pendingCoverPreviewRef = useRef<string | null>(null)
  const pendingGuidePreviewRef = useRef<string | null>(null)
  pendingCoverPreviewRef.current = pendingCoverPreview
  pendingGuidePreviewRef.current = pendingGuidePreview

  const load = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'resources'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'career-guides'] }),
    ])

  useEffect(() => {
    return () => {
      revokePreviewUrl(pendingCoverPreviewRef.current)
      revokePreviewUrl(pendingGuidePreviewRef.current)
    }
  }, [])

  const resourceFormTitle = useMemo(
    () => (editingResource ? 'Edit library item' : 'New library item'),
    [editingResource],
  )

  function clearPendingCover() {
    revokePreviewUrl(pendingCoverPreview)
    setPendingCover(null)
    setPendingCoverPreview(null)
  }

  function clearPendingGuidePhoto() {
    revokePreviewUrl(pendingGuidePreview)
    setPendingGuidePhoto(null)
    setPendingGuidePreview(null)
  }

  function pickCover(file: File) {
    clearPendingCover()
    setPendingCover(file)
    setPendingCoverPreview(previewUrlForFile(file))
  }

  function pickGuidePhoto(file: File) {
    clearPendingGuidePhoto()
    setPendingGuidePhoto(file)
    setPendingGuidePreview(previewUrlForFile(file))
  }

  function openCreateResource() {
    setEditingResource(null)
    setCoverUrl('')
    clearPendingCover()
    setTags([])
    setTagInput('')
    setResourcePublished(true)
    setShowResourceForm(true)
    setShowCareerGuideForm(false)
    setEditingCareerGuide(null)
  }

  function openEditResource(row: ResourceRow) {
    setEditingResource(row)
    setCoverUrl(row.coverUrl ?? row.coverRaw ?? '')
    clearPendingCover()
    setTags(row.tags ?? [])
    setTagInput('')
    setResourcePublished(row.published)
    setShowResourceForm(true)
    setShowCareerGuideForm(false)
    setEditingCareerGuide(null)
  }

  function openCreateCareerGuide() {
    setEditingCareerGuide(null)
    setGuidePhoto('')
    clearPendingGuidePhoto()
    setGuidePublished(true)
    setShowCareerGuideForm(true)
    setShowResourceForm(false)
    setEditingResource(null)
  }

  function openEditCareerGuide(row: CareerGuideRow) {
    setEditingCareerGuide(row)
    setGuidePhoto(row.photoUrl ?? row.photoKey ?? '')
    clearPendingGuidePhoto()
    setGuidePublished(row.published)
    setShowCareerGuideForm(true)
    setShowResourceForm(false)
    setEditingResource(null)
  }

  function closeForms() {
    setShowResourceForm(false)
    setShowCareerGuideForm(false)
    setEditingResource(null)
    setEditingCareerGuide(null)
    setCoverUrl('')
    clearPendingCover()
    setTags([])
    setTagInput('')
    setGuidePhoto('')
    clearPendingGuidePhoto()
  }

  function addTagFromInput() {
    const next = parseTags(tagInput)
    if (!next.length) return
    setTags((prev) => Array.from(new Set([...prev, ...next])).slice(0, 12))
    setTagInput('')
  }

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
          toast.success(next ? 'Resource published' : 'Resource unpublished')
          await load()
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : 'Update failed')
        }
      },
    })
  }

  function toggleCareerGuide(row: CareerGuideRow) {
    const next = !row.published
    ask({
      title: next ? `Publish ${row.title}?` : `Unpublish ${row.title}?`,
      description: next
        ? 'This item will appear in Career Guide.'
        : 'This item will be hidden from Career Guide.',
      confirmLabel: next ? 'Publish' : 'Unpublish',
      tone: next ? 'primary' : 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/career-guides/${row.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ published: next }),
          })
          toast.success(next ? 'Published' : 'Unpublished')
          await load()
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : 'Update failed')
        }
      },
    })
  }

  function deleteResource(row: ResourceRow) {
    ask({
      title: `Delete “${row.title}”?`,
      description: 'This removes the Library item permanently.',
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/resources/${row.id}`, { method: 'DELETE' })
          toast.success('Library item deleted.')
          if (editingResource?.id === row.id) closeForms()
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not delete.',
          )
        }
      },
    })
  }

  function deleteCareerGuide(row: CareerGuideRow) {
    ask({
      title: `Delete “${row.title}”?`,
      description: 'This removes the Career Guide card permanently.',
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/career-guides/${row.id}`, { method: 'DELETE' })
          toast.success('Career Guide item deleted.')
          if (editingCareerGuide?.id === row.id) closeForms()
          await load()
        } catch (err) {
          toast.error(
            err instanceof ApiError ? err.message : 'Could not delete.',
          )
        }
      },
    })
  }

  async function onSaveResource(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const fromInput = parseTags(String(fd.get('tags') ?? ''))
    const finalTags = Array.from(new Set([...tags, ...fromInput])).slice(0, 12)
    setSaving(true)
    try {
      let nextCover = coverUrl.trim()
      if (pendingCover) {
        nextCover = await uploadAdminImage(pendingCover, 'resources')
        setCoverUrl(nextCover)
        clearPendingCover()
      }
      const body = {
        title: String(fd.get('title') ?? '').trim(),
        description: String(fd.get('description') ?? '').trim(),
        type: String(fd.get('type') ?? 'document'),
        urlOrKey: String(fd.get('urlOrKey') ?? '').trim(),
        category: String(fd.get('category') ?? '').trim(),
        access: String(fd.get('access') ?? 'free'),
        intro: String(fd.get('intro') ?? '').trim() || null,
        coverUrl: nextCover || null,
        tags: finalTags,
        published: fd.get('published') === 'on',
      }
      if (editingResource) {
        await api(`/admin/resources/${editingResource.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        })
        toast.success('Content updated.')
      } else {
        await api('/admin/resources', {
          method: 'POST',
          body: JSON.stringify({
            ...body,
            intro: body.intro || undefined,
            coverUrl: body.coverUrl || undefined,
          }),
        })
        toast.success('Content added to the library.')
      }
      closeForms()
      await load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not save resource.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function onSaveCareerGuide(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setSaving(true)
    try {
      let nextPhoto = guidePhoto.trim()
      if (pendingGuidePhoto) {
        nextPhoto = await uploadAdminImage(pendingGuidePhoto, 'career_guides')
        setGuidePhoto(nextPhoto)
        clearPendingGuidePhoto()
      }
      const body = {
        title: String(fd.get('title') ?? '').trim(),
        field: String(fd.get('field') ?? '').trim(),
        description: String(fd.get('description') ?? '').trim(),
        photoKey: nextPhoto || null,
        linkUrl: String(fd.get('linkUrl') ?? '').trim() || null,
        published: fd.get('published') === 'on',
      }
      if (editingCareerGuide) {
        await api(`/admin/career-guides/${editingCareerGuide.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        })
        toast.success('Career Guide item updated.')
      } else {
        await api('/admin/career-guides', {
          method: 'POST',
          body: JSON.stringify({
            ...body,
            photoKey: body.photoKey || undefined,
            linkUrl: body.linkUrl || undefined,
          }),
        })
        toast.success('Career Guide item added.')
      }
      closeForms()
      await load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not save Career Guide item.',
      )
    } finally {
      setSaving(false)
    }
  }

  const resourceColumns: Column<ResourceRow>[] = [
    {
      key: 'item',
      header: 'Item',
      className: 'min-w-[18rem]',
      cell: (r) => (
        <div className="flex items-start gap-3">
          <Thumb src={r.coverUrl} fallback="No img" className="h-12 w-16 text-[10px]" />
          <div className="min-w-0 space-y-1">
            <p className="font-medium text-ink">{r.title}</p>
            {r.intro ? (
              <p className="line-clamp-2 text-xs text-ink-muted">{r.intro}</p>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      cell: (r) => <span className="text-ink-muted">{r.category}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      cell: (r) => <span className="capitalize text-ink-muted">{r.type}</span>,
    },
    {
      key: 'access',
      header: 'Access',
      cell: (r) => (
        <Chip tone={r.access === 'premium' ? 'waiting' : 'success'}>
          {r.access}
        </Chip>
      ),
    },
    {
      key: 'tags',
      header: 'Tags',
      hideBelow: 'lg',
      className: 'min-w-[10rem]',
      cell: (r) =>
        r.tags?.length ? (
          <TagPills tags={r.tags} />
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => (
        <Chip tone={r.published ? 'success' : 'neutral'}>
          {r.published ? 'Published' : 'Draft'}
        </Chip>
      ),
    },
    {
      key: 'updated',
      header: 'Updated',
      hideBelow: 'xl',
      className: 'whitespace-nowrap',
      cell: (r) => (
        <span className="text-ink-muted">{formatDate(r.updatedAt)}</span>
      ),
    },
  ]

  const guideColumns: Column<CareerGuideRow>[] = [
    {
      key: 'item',
      header: 'Guide item',
      className: 'min-w-[18rem]',
      cell: (g) => (
        <div className="flex items-start gap-3">
          <Thumb src={g.photoUrl} fallback={g.title.slice(0, 1)} className="h-11 w-11" />
          <div className="min-w-0">
            <p className="font-medium text-ink">{g.title}</p>
            <ExpandableText text={g.description} className="text-xs" />
          </div>
        </div>
      ),
    },
    {
      key: 'field',
      header: 'Field',
      cell: (g) => <span className="text-ink-muted">{g.field}</span>,
    },
    {
      key: 'link',
      header: 'Link',
      hideBelow: 'md',
      cell: (g) =>
        g.linkUrl ? (
          <a
            href={g.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block max-w-[14rem] truncate text-brand hover:underline"
          >
            {g.linkUrl.replace(/^https?:\/\//i, '')}
          </a>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (g) => (
        <Chip tone={g.published ? 'success' : 'neutral'}>
          {g.published ? 'Published' : 'Draft'}
        </Chip>
      ),
    },
    {
      key: 'order',
      header: 'Order',
      hideBelow: 'lg',
      className: 'text-right',
      cell: (g) => <span className="text-ink-muted">{g.sortOrder ?? '—'}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="Library & resources"
        description="Upload free or premium videos and documents, and curate the Career Guide industry cards students browse."
      />

      <Tabs
        label="Content type"
        active={tab}
        onChange={(next) => {
          closeForms()
          setTab(next)
        }}
        items={[
          {
            key: 'library',
            label: 'Library & resources',
            count: tab === 'library' ? resources.pagination.total : null,
          },
          {
            key: 'career-guide',
            label: 'Career Guide',
            count: tab === 'career-guide' ? guides.pagination.total : null,
          },
        ]}
      />

      {tab === 'library' ? (
        <DataTable
          list={resources}
          columns={resourceColumns}
          rowKey={(r) => r.id}
          itemLabel="items"
          searchPlaceholder="Search title, category, tags"
          emptyMessage="No content yet. Use Add content to upload free or premium items."
          toolbarActions={
            <Button
              type="button"
              className="!min-h-10 !px-4 !text-sm"
              onClick={openCreateResource}
            >
              <PlusIcon className="h-4 w-4" weight="bold" />
              Add content
            </Button>
          }
          filters={
            <>
              <FilterSelect
                label="Access"
                value={resources.filters.access}
                onChange={(v) => resources.setFilter('access', v)}
                options={[
                  { value: '', label: 'All' },
                  { value: 'free', label: 'Free' },
                  { value: 'premium', label: 'Premium' },
                ]}
              />
              <FilterSelect
                label="Status"
                value={resources.filters.published}
                onChange={(v) => resources.setFilter('published', v)}
                options={PUBLISHED_OPTIONS}
              />
            </>
          }
          actions={(r) => [
            {
              label: 'Edit',
              icon: <PencilSimpleIcon weight="bold" />,
              onSelect: () => openEditResource(r),
            },
            {
              label: 'Open content',
              icon: <ArrowSquareOutIcon weight="bold" />,
              href: r.urlOrKey && /^https?:\/\//i.test(r.urlOrKey) ? r.urlOrKey : undefined,
              hidden: !r.urlOrKey || !/^https?:\/\//i.test(r.urlOrKey),
            },
            {
              label: r.published ? 'Unpublish' : 'Publish',
              icon: r.published ? (
                <EyeSlashIcon weight="bold" />
              ) : (
                <EyeIcon weight="bold" />
              ),
              onSelect: () => toggleResource(r),
            },
            {
              label: 'Delete',
              icon: <TrashIcon weight="bold" />,
              tone: 'danger',
              onSelect: () => deleteResource(r),
            },
          ]}
        />
      ) : (
        <DataTable
          list={guides}
          columns={guideColumns}
          rowKey={(g) => g.id}
          itemLabel="guide items"
          searchPlaceholder="Search title or description"
          emptyMessage="No Career Guide items yet."
          toolbarActions={
            <Button
              type="button"
              className="!min-h-10 !px-4 !text-sm"
              onClick={openCreateCareerGuide}
            >
              <PlusIcon className="h-4 w-4" weight="bold" />
              Add guide item
            </Button>
          }
          filters={
            <>
              <FilterSelect
                label="Field"
                value={guides.filters.field}
                onChange={(v) => guides.setFilter('field', v)}
                options={[
                  { value: '', label: 'All fields' },
                  ...CAREER_GUIDE_FIELDS.map((f) => ({ value: f, label: f })),
                ]}
              />
              <FilterSelect
                label="Status"
                value={guides.filters.published}
                onChange={(v) => guides.setFilter('published', v)}
                options={PUBLISHED_OPTIONS}
              />
            </>
          }
          actions={(guide) => [
            {
              label: 'Edit',
              icon: <PencilSimpleIcon weight="bold" />,
              onSelect: () => openEditCareerGuide(guide),
            },
            {
              label: 'Open link',
              icon: <ArrowSquareOutIcon weight="bold" />,
              href: guide.linkUrl ?? undefined,
              hidden: !guide.linkUrl,
            },
            {
              label: guide.published ? 'Unpublish' : 'Publish',
              icon: guide.published ? (
                <EyeSlashIcon weight="bold" />
              ) : (
                <EyeIcon weight="bold" />
              ),
              onSelect: () => toggleCareerGuide(guide),
            },
            {
              label: 'Delete',
              icon: <TrashIcon weight="bold" />,
              tone: 'danger',
              onSelect: () => deleteCareerGuide(guide),
            },
          ]}
        />
      )}
      <SlideOver
        open={showResourceForm}
        onClose={closeForms}
        size="lg"
        eyebrow={editingResource ? 'Library item' : 'Add content'}
        title={resourceFormTitle}
        description="Upload free or premium videos and documents for the student library."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closeForms}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="admin-resource-form"
              loading={saving}
            >
              {editingResource ? 'Save changes' : 'Save content'}
            </Button>
          </>
        }
      >
        <form
          id="admin-resource-form"
          key={editingResource?.id ?? 'new-resource'}
          onSubmit={onSaveResource}
          className="space-y-4"
        >
          <Input
            name="title"
            label="Title"
            required
            defaultValue={editingResource?.title ?? ''}
          />
          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">Long description</span>
            <p className="text-ink-muted">
              Full detail shown on the content page after click.
            </p>
            <textarea
              name="description"
              required
              rows={4}
              defaultValue={editingResource?.description ?? ''}
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              name="type"
              label="Type"
              required
              defaultValue={editingResource?.type ?? 'document'}
              options={[
                { value: 'document', label: 'Document' },
                { value: 'video', label: 'Video' },
              ]}
            />
            <Select
              name="access"
              label="Access"
              required
              defaultValue={editingResource?.access ?? 'free'}
              options={[
                { value: 'free', label: 'Free' },
                { value: 'premium', label: 'Premium (subscription)' },
              ]}
            />
          </div>
          <Input
            name="category"
            label="Category"
            required
            defaultValue={editingResource?.category ?? ''}
            helperText="e.g. Careers, Soft skills, Portfolio"
          />
          <Input
            name="urlOrKey"
            label="Content URL or storage key"
            required
            defaultValue={editingResource?.urlOrKey ?? ''}
            helperText="Public link to the video/document, or storage object key."
          />
          <ImagePicker
            label="Cover image (optional)"
            value={coverUrl}
            pendingPreview={pendingCoverPreview}
            onPickFile={pickCover}
            onChange={(url) => {
              clearPendingCover()
              setCoverUrl(url)
            }}
            onClear={() => {
              clearPendingCover()
              setCoverUrl('')
            }}
          />
          <Input
            name="intro"
            label="Short description"
            defaultValue={editingResource?.intro ?? ''}
            helperText="Card teaser — one or two sentences."
          />
          <div className="space-y-2">
            <Input
              name="tags"
              label="Tags / hashtags"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault()
                  addTagFromInput()
                }
              }}
              placeholder="careers, portfolio"
              helperText="Press Enter to add. Shown as pills."
            />
            <TagPills
              tags={tags}
              onRemove={(tag) =>
                setTags((prev) => prev.filter((t) => t !== tag))
              }
            />
            {tagInput.trim() ? (
              <Button
                type="button"
                variant="secondary"
                className="!min-h-8 !px-3 !text-sm"
                onClick={addTagFromInput}
              >
                Add tags
              </Button>
            ) : null}
          </div>
          <Switch
            name="published"
            checked={resourcePublished}
            onChange={setResourcePublished}
            label="Published"
          />
        </form>
      </SlideOver>

      <SlideOver
        open={showCareerGuideForm}
        onClose={closeForms}
        size="md"
        eyebrow="Career Guide"
        title={editingCareerGuide ? 'Edit guide item' : 'New guide item'}
        description="Industry cards appear in Career Guide when published. Add a link to make a card clickable."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closeForms}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="admin-career-guide-form"
              loading={saving}
            >
              {editingCareerGuide ? 'Save changes' : 'Save item'}
            </Button>
          </>
        }
      >
        <form
          id="admin-career-guide-form"
          key={editingCareerGuide?.id ?? 'new-career-guide'}
          onSubmit={onSaveCareerGuide}
          className="space-y-4"
        >
          <Input
            name="title"
            label="Title"
            required
            defaultValue={editingCareerGuide?.title ?? ''}
            helperText="Card title — e.g. pathway or day-in-the-life topic."
          />
          <Select
            name="field"
            label="Field / industry"
            required
            defaultValue={editingCareerGuide?.field ?? CAREER_GUIDE_FIELDS[0]}
            options={CAREER_GUIDE_FIELDS.map((f) => ({ value: f, label: f }))}
          />
          <ImagePicker
            label="Industry image (optional)"
            value={guidePhoto}
            pendingPreview={pendingGuidePreview}
            onPickFile={pickGuidePhoto}
            onChange={(url) => {
              clearPendingGuidePhoto()
              setGuidePhoto(url)
            }}
            onClear={() => {
              clearPendingGuidePhoto()
              setGuidePhoto('')
            }}
          />
          <Input
            name="linkUrl"
            label="Link / URL (optional)"
            type="url"
            defaultValue={editingCareerGuide?.linkUrl ?? ''}
            helperText="If set, the student card opens this link."
            placeholder="https://"
          />
          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold text-ink">Description</span>
            <textarea
              name="description"
              required
              rows={3}
              defaultValue={editingCareerGuide?.description ?? ''}
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink"
            />
          </label>
          <Switch
            name="published"
            checked={guidePublished}
            onChange={setGuidePublished}
            label="Published"
          />
        </form>
      </SlideOver>

      {confirmDialog}
    </>
  )
}
