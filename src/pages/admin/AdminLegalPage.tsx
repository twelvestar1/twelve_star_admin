import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDownIcon,
  ArrowSquareOutIcon,
  ArrowUpIcon,
  CaretDownIcon,
  PlusIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { Button } from '../../components/ui/Button'
import { useConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Tabs, useUrlTab } from '../../components/ui/Tabs'
import { Textarea } from '../../components/ui/Textarea'
import { toast } from '../../components/ui/Toast'
import { APP_CONFIG } from '../../config/app'
import { ApiError, api } from '../../lib/api'
import { cn } from '../../lib/cn'

type LegalBullet = {
  lead?: string
  text: string
}

type LegalSection = {
  id: string
  heading: string
  paragraphs?: string[]
  bullets?: LegalBullet[]
  afterParagraphs?: string[]
}

type LegalContent = {
  intro: string[]
  sections: LegalSection[]
}

type LegalDocResponse = {
  slug: string
  title: string
  subtitle: string
  lastUpdated: string
  content: LegalContent
  updatedAt: string
}

const SLUGS = ['privacy-policy', 'terms-of-use'] as const
type LegalSlug = (typeof SLUGS)[number]

function paragraphsToText(list?: string[]): string {
  return (list ?? []).join('\n\n')
}

function textToParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

type DraftSection = {
  id: string
  heading: string
  paragraphsText: string
  bullets: LegalBullet[]
  afterParagraphsText: string
}

function toDraft(s: LegalSection): DraftSection {
  return {
    id: s.id,
    heading: s.heading,
    paragraphsText: paragraphsToText(s.paragraphs),
    bullets: s.bullets ?? [],
    afterParagraphsText: paragraphsToText(s.afterParagraphs),
  }
}
function slugifyId(heading: string, fallback: string): string {
  const s = heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return s || fallback
}

function todayFormatted(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function AdminLegalPage() {
  const queryClient = useQueryClient()
  const [slug, setSlug] = useUrlTab(SLUGS, 'privacy-policy')
  const { ask, dialog: confirmDialog } = useConfirmDialog()

  const query = useQuery({
    queryKey: ['admin', 'legal', slug],
    queryFn: () => api<{ document: LegalDocResponse }>(`/admin/legal/${slug}`),
  })

  const doc = query.data?.document ?? null

  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const [introText, setIntroText] = useState('')
  const [sections, setSections] = useState<DraftSection[]>([])
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!doc) return
    setTitle(doc.title)
    setSubtitle(doc.subtitle)
    setLastUpdated(doc.lastUpdated)
    setIntroText(paragraphsToText(doc.content?.intro))
    setSections((doc.content?.sections ?? []).map(toDraft))
    setOpenSections({ 0: true })
    setSaveError(null)
    setDirty(false)
  }, [doc])

  function markDirty() {
    if (!dirty) setDirty(true)
    if (saveError) setSaveError(null)
  }

  function handleTabChange(next: LegalSlug) {
    if (next === slug) return
    if (!dirty) {
      setSlug(next)
      return
    }
    ask({
      title: 'Discard unsaved changes?',
      description:
        'You have unsaved edits on this document. Switching tabs will discard them.',
      confirmLabel: 'Discard & switch',
      tone: 'danger',
      onConfirm: () => {
        setDirty(false)
        setSaveError(null)
        setSlug(next)
      },
    })
  }

  function updateSection(index: number, patch: Partial<DraftSection>) {
    setSections((prev) =>
      prev.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    )
    markDirty()
  }

  function moveSection(index: number, delta: -1 | 1) {
    const next = index + delta
    if (next < 0 || next >= sections.length) return
    setSections((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(index, 1)
      copy.splice(next, 0, item)
      return copy
    })
    setOpenSections((prev) => ({
      ...prev,
      [index]: prev[next] ?? false,
      [next]: prev[index] ?? false,
    }))
    markDirty()
  }

  function removeSection(index: number) {
    const heading = sections[index]?.heading || `Section ${index + 1}`
    ask({
      title: `Remove “${heading}”?`,
      description: 'This removes the section from the draft. Save changes to publish.',
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: () => {
        setSections((prev) => prev.filter((_, i) => i !== index))
        markDirty()
      },
    })
  }

  function addSection() {
    const nextIndex = sections.length
    setSections((prev) => [
      ...prev,
      {
        id: `section-${Date.now()}`,
        heading: '',
        paragraphsText: '',
        bullets: [],
        afterParagraphsText: '',
      },
    ])
    setOpenSections((prev) => ({ ...prev, [nextIndex]: true }))
    markDirty()
  }

  function addBullet(sectionIndex: number) {
    const current = sections[sectionIndex]?.bullets ?? []
    updateSection(sectionIndex, {
      bullets: [...current, { lead: '', text: '' }],
    })
  }

  function updateBullet(
    sectionIndex: number,
    bulletIndex: number,
    patch: Partial<LegalBullet>,
  ) {
    const current = sections[sectionIndex]?.bullets ?? []
    updateSection(sectionIndex, {
      bullets: current.map((b, i) => (i === bulletIndex ? { ...b, ...patch } : b)),
    })
  }

  function removeBullet(sectionIndex: number, bulletIndex: number) {
    const current = sections[sectionIndex]?.bullets ?? []
    updateSection(sectionIndex, {
      bullets: current.filter((_, i) => i !== bulletIndex),
    })
  }

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Title is required.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const cleanedSections: LegalSection[] = sections.map((s, i) => {
        const heading = s.heading.trim() || `Section ${i + 1}`
        const paragraphs = textToParagraphs(s.paragraphsText)
        const bullets = s.bullets
          .map((b) => ({
            ...(b.lead?.trim() ? { lead: b.lead.trim() } : {}),
            text: b.text.trim(),
          }))
          .filter((b) => b.text.length > 0)
        const afterParagraphs = textToParagraphs(s.afterParagraphsText)

        return {
          id: s.id && !s.id.startsWith('section-') ? s.id : slugifyId(heading, `section-${i + 1}`),
          heading,
          ...(paragraphs.length ? { paragraphs } : {}),
          ...(bullets.length ? { bullets } : {}),
          ...(afterParagraphs.length ? { afterParagraphs } : {}),
        }
      })

      const content: LegalContent = {
        intro: textToParagraphs(introText),
        sections: cleanedSections,
      }

      const res = await api<{ document: LegalDocResponse }>(`/admin/legal/${slug}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: title.trim(),
          subtitle: subtitle.trim(),
          lastUpdated: lastUpdated.trim() || todayFormatted(),
          content,
        }),
      })

      queryClient.setQueryData(['admin', 'legal', slug], res)
      setDirty(false)
      toast.success(`${res.document.title} saved.`)
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not save legal document. Please try again.'
      setSaveError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const publicUrl = `${APP_CONFIG.mainAppUrl}${slug === 'privacy-policy' ? '/privacy' : '/terms'}`

  return (
    <>
      <PageHeader
        title="Legal documents"
        description="Edit the Privacy Policy and Terms of Use shown on the public site."
        actions={
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-paper"
          >
            View live page
            <ArrowSquareOutIcon className="h-4 w-4" weight="bold" aria-hidden />
          </a>
        }
      />

      <Tabs
        label="Legal document"
        active={slug}
        onChange={(next) => handleTabChange(next as LegalSlug)}
        items={[
          { key: 'privacy-policy', label: 'Privacy Policy' },
          { key: 'terms-of-use', label: 'Terms of Use' },
        ]}
      />

      {query.isLoading ? (
        <p className="mt-6 text-sm text-ink-muted">Loading document…</p>
      ) : query.error ? (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-subtle px-4 py-3 text-sm text-danger"
        >
          <p>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Could not load legal document.'}
          </p>
          <Button
            type="button"
            variant="secondary"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <form onSubmit={onSave} className="mt-6 space-y-6">
          <section className="rounded-lg border border-line bg-surface p-4 md:p-5">
            <h2 className="text-base font-semibold text-ink">Header & metadata</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Input
                label="Title"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  markDirty()
                }}
              />
              <div>
                <Input
                  label="Last updated"
                  required
                  value={lastUpdated}
                  placeholder="e.g. 19 December 2026"
                  onChange={(e) => {
                    setLastUpdated(e.target.value)
                    markDirty()
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setLastUpdated(todayFormatted())
                    markDirty()
                  }}
                  className="mt-1 text-xs font-semibold text-brand hover:underline"
                >
                  Set to today ({todayFormatted()})
                </button>
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Subtitle"
                  value={subtitle}
                  onChange={(e) => {
                    setSubtitle(e.target.value)
                    markDirty()
                  }}
                />
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 md:p-5">
            <h2 className="text-base font-semibold text-ink">Introduction</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Separate paragraphs with a blank line.
            </p>
            <div className="mt-3">
              <Textarea
                label="Intro paragraphs"
                rows={5}
                value={introText}
                onChange={(e) => {
                  setIntroText(e.target.value)
                  markDirty()
                }}
              />
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Sections ({sections.length})
                </h2>
                <p className="text-sm text-ink-muted">
                  Click a section to expand and edit its paragraphs or bullet points.
                </p>
              </div>
              <Button type="button" variant="secondary" onClick={addSection}>
                <PlusIcon className="h-4 w-4" weight="bold" aria-hidden />
                Add section
              </Button>
            </div>

            {sections.map((section, index) => {
              const isOpen = Boolean(openSections[index])
              const bullets = section.bullets ?? []
              return (
                <article
                  key={`${section.id}-${index}`}
                  className="rounded-lg border border-line bg-surface"
                >
                  <div className="flex items-center gap-2 px-4 py-3">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenSections((prev) => ({
                          ...prev,
                          [index]: !prev[index],
                        }))
                      }
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <CaretDownIcon
                        className={cn(
                          'h-4 w-4 shrink-0 text-ink-subtle transition-transform',
                          isOpen ? 'rotate-0' : '-rotate-90',
                        )}
                        weight="bold"
                      />
                      <span className="text-xs font-semibold text-ink-subtle">
                        {index + 1}.
                      </span>
                      <span className="truncate text-sm font-semibold text-ink">
                        {section.heading || 'Untitled section'}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label="Move section up"
                        disabled={index === 0}
                        onClick={() => moveSection(index, -1)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-paper hover:text-ink disabled:opacity-30"
                      >
                        <ArrowUpIcon className="h-4 w-4" weight="bold" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move section down"
                        disabled={index === sections.length - 1}
                        onClick={() => moveSection(index, 1)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-paper hover:text-ink disabled:opacity-30"
                      >
                        <ArrowDownIcon className="h-4 w-4" weight="bold" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove section"
                        onClick={() => removeSection(index)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-danger hover:bg-danger-subtle"
                      >
                        <TrashIcon className="h-4 w-4" weight="bold" />
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="space-y-4 border-t border-line px-4 py-4">
                      <Input
                        label="Heading"
                        value={section.heading}
                        onChange={(e) =>
                          updateSection(index, { heading: e.target.value })
                        }
                      />

                      <Textarea
                        label="Paragraphs"
                        helperText="Separate paragraphs with a blank line."
                        rows={4}
                        value={section.paragraphsText}
                        onChange={(e) =>
                          updateSection(index, { paragraphsText: e.target.value })
                        }
                      />

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-ink">
                            Bullet points ({bullets.length})
                          </span>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => addBullet(index)}
                          >
                            <PlusIcon className="h-3.5 w-3.5" weight="bold" aria-hidden />
                            Add bullet
                          </Button>
                        </div>
                        {bullets.map((bullet, bIndex) => (
                          <div
                            key={bIndex}
                            className="grid gap-2 rounded-md border border-line bg-paper p-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto]"
                          >
                            <Input
                              label="Bold lead (optional)"
                              placeholder="e.g. Students:"
                              value={bullet.lead ?? ''}
                              onChange={(e) =>
                                updateBullet(index, bIndex, { lead: e.target.value })
                              }
                            />
                            <Input
                              label="Text"
                              value={bullet.text}
                              onChange={(e) =>
                                updateBullet(index, bIndex, { text: e.target.value })
                              }
                            />
                            <div className="flex items-end">
                              <button
                                type="button"
                                aria-label="Remove bullet"
                                onClick={() => removeBullet(index, bIndex)}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-danger hover:bg-danger-subtle"
                              >
                                <TrashIcon className="h-4 w-4" weight="bold" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <Textarea
                        label="Closing paragraphs (optional)"
                        helperText="Shown below the bullet points. Separate paragraphs with a blank line."
                        rows={3}
                        value={section.afterParagraphsText}
                        onChange={(e) =>
                          updateSection(index, { afterParagraphsText: e.target.value })
                        }
                      />
                    </div>
                  ) : null}
                </article>
              )
            })}
          </section>

          {saveError ? (
            <p
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger-subtle px-4 py-3 text-sm text-danger"
            >
              {saveError}
            </p>
          ) : null}

          <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface/95 px-4 py-3 shadow-md backdrop-blur">
            <p className="text-xs text-ink-muted">
              {dirty
                ? 'You have unsaved changes.'
                : doc?.updatedAt
                  ? `Last saved ${new Date(doc.updatedAt).toLocaleString()}`
                  : 'All changes saved.'}
            </p>
            <Button type="submit" loading={saving} disabled={!dirty && !saving}>
              Save changes
            </Button>
          </div>
        </form>
      )}

      {confirmDialog}
    </>
  )
}
