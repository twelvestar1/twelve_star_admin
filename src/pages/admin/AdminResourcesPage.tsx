import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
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

export function AdminResourcesPage() {
  const [resources, setResources] = useState<ResourceRow[]>([])
  const [careerGuides, setCareerGuides] = useState<CareerGuideRow[]>([])
  const [error, setError] = useState<string | null>(null)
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

  const load = useCallback(async () => {
    try {
      const [r, guidesRes] = await Promise.all([
        api<{ resources: ResourceRow[] }>('/admin/resources'),
        api<{ careerGuides: CareerGuideRow[] }>('/admin/career-guides'),
      ])
      setResources(r.resources)
      setCareerGuides(guidesRes.careerGuides)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load resources or Career Guide.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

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
      title: `Permanently delete “${row.title}”?`,
      description: 'This removes the item from the Career Library permanently and cannot be undone.',
      confirmLabel: 'Delete permanently',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await api(`/admin/resources/${row.id}`, { method: 'DELETE' })
          toast.success('Library item permanently deleted.')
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

  return (
    <AppShell>
      <PageHeader
        title="Career content"
        description="Upload free or premium videos and documents. Students subscribe for premium access."
        actions={
          <Button type="button" onClick={openCreateResource}>
            Add content
          </Button>
        }
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink">Library</h2>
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
              {resources.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-ink-muted"
                  >
                    No content yet. Use Add content to upload free or premium
                    items.
                  </td>
                </tr>
              ) : (
                resources.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3 font-medium text-ink">
                      <div className="flex items-start gap-3">
                        <div className="h-12 w-16 shrink-0 overflow-hidden rounded-md border border-line bg-paper">
                          {r.coverUrl ? (
                            <img
                              src={r.coverUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[10px] text-ink-subtle">
                              No img
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <p>{r.title}</p>
                          <p className="text-ink-muted">{r.category}</p>
                          <TagPills tags={r.tags ?? []} />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{r.type}</td>
                    <td className="px-4 py-3">
                      <Chip
                        tone={r.access === 'premium' ? 'waiting' : 'success'}
                      >
                        {r.access}
                      </Chip>
                    </td>
                    <td className="px-4 py-3">
                      <Chip tone={r.published ? 'success' : 'neutral'}>
                        {r.published ? 'Published' : 'Draft'}
                      </Chip>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() => openEditResource(r)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() => toggleResource(r)}
                        >
                          {r.published ? 'Unpublish' : 'Publish'}
                        </Button>
                        <Button
                          type="button"
                          variant="tertiary"
                          className="!min-h-9 !px-2 !text-sm text-danger"
                          onClick={() => deleteResource(r)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Career Guide</h2>
          <Button type="button" variant="secondary" onClick={openCreateCareerGuide}>
            Add guide item
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Field</th>
                <th className="px-4 py-3">Link</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {careerGuides.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-ink-muted"
                  >
                    No Career Guide items yet.
                  </td>
                </tr>
              ) : (
                careerGuides.map((guide) => (
                  <tr key={guide.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3 font-medium text-ink">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 overflow-hidden rounded-md border border-line bg-paper">
                          {guide.photoUrl ? (
                            <img
                              src={guide.photoUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs font-semibold text-brand">
                              {guide.title.slice(0, 1)}
                            </div>
                          )}
                        </div>
                        <span>{guide.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{guide.field}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {guide.linkUrl ? (
                        <a
                          href={guide.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand hover:underline"
                        >
                          Open
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Chip tone={guide.published ? 'success' : 'neutral'}>
                        {guide.published ? 'Published' : 'Draft'}
                      </Chip>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() => openEditCareerGuide(guide)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm"
                          onClick={() => toggleCareerGuide(guide)}
                        >
                          {guide.published ? 'Unpublish' : 'Publish'}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          className="!min-h-9 !px-3 !text-sm text-danger"
                          onClick={() => deleteCareerGuide(guide)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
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
    </AppShell>
  )
}
