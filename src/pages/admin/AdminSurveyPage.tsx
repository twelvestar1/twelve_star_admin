import { useCallback, useEffect, useRef, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { Switch } from '../../components/ui/Switch'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

type SurveyQuestion = {
  id?: string
  version: number
  position: number
  text: string
  options: string[]
  active: boolean
  allowMultiple: boolean
}

function asOptions(options: unknown): string[] {
  if (Array.isArray(options)) return options.map(String)
  if (typeof options === 'string') {
    try {
      const parsed = JSON.parse(options) as unknown
      return Array.isArray(parsed) ? parsed.map(String) : []
    } catch {
      return []
    }
  }
  return []
}

function editOptions(options: string[]): string[] {
  if (options.length >= 2) return options
  return [...options, ...Array.from({ length: 2 - options.length }, () => '')]
}

function cleanedOptions(options: string[]): string[] {
  return options.map((option) => option.trim()).filter(Boolean)
}

function optionSaveError(questionText: string, options: string[]): string | null {
  if (options.length < 2) {
    return `“${questionText}” needs at least two options.`
  }
  const seen = new Set<string>()
  for (const option of options) {
    const key = option.toLowerCase()
    if (seen.has(key)) {
      return `“${questionText}” has a duplicate option.`
    }
    seen.add(key)
  }
  return null
}

export function AdminSurveyPage() {
  const [questions, setQuestions] = useState<SurveyQuestion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)
  const listRef = useRef<HTMLOListElement>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api<{ questions: SurveyQuestion[] }>(
        '/admin/survey/questions',
      ).catch(async () => {
        // Fallback if admin list route not yet deployed
        const pub = await api<{ questions: SurveyQuestion[] }>(
          '/survey/questions',
        )
        return {
          questions: pub.questions.map((q) => ({
            ...q,
            options: asOptions(q.options),
            active: true,
            allowMultiple: Boolean(q.allowMultiple),
          })),
        }
      })
      setQuestions(
        data.questions.map((q, i) => ({
          id: q.id,
          version: q.version ?? 1,
          position: q.position ?? i + 1,
          text: q.text,
          options: editOptions(asOptions(q.options)),
          active: q.active !== false,
          allowMultiple: Boolean(q.allowMultiple),
        })),
      )
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load survey questions.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function updateQuestion(index: number, patch: Partial<SurveyQuestion>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, ...patch } : q)),
    )
  }

  function addQuestion() {
    setEditing(true)
    setQuestions((prev) => {
      const newIndex = prev.length
      setExpandedIndex(newIndex)
      requestAnimationFrame(() => {
        const el = listRef.current?.children[newIndex] as HTMLElement | undefined
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
      return [
        ...prev,
        {
          position: newIndex + 1,
          text: '',
          options: ['', ''],
          active: true,
          allowMultiple: false,
          version: 1,
        },
      ]
    })
  }

  function removeQuestion(index: number) {
    setQuestions((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((q, i) => ({ ...q, position: i + 1 })),
    )
  }

  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== questionIndex) return q
        const options = q.options.slice()
        options[optionIndex] = value
        return { ...q, options }
      }),
    )
  }

  function addOption(questionIndex: number) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === questionIndex ? { ...q, options: [...q.options, ''] } : q,
      ),
    )
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== questionIndex || q.options.length <= 2) return q
        return {
          ...q,
          options: q.options.filter((_, idx) => idx !== optionIndex),
        }
      }),
    )
  }

  async function save() {
    const cleaned = questions
      .map((q, i) => ({
        ...q,
        position: i + 1,
        text: q.text.trim(),
        options: cleanedOptions(q.options),
      }))
      .filter((q) => q.text.length > 0)

    if (cleaned.length === 0) {
      toast.error('Add at least one question with text.')
      return
    }

    for (const q of cleaned) {
      const problem = optionSaveError(q.text, q.options)
      if (problem) {
        toast.error(problem)
        return
      }
    }

    setSaving(true)
    try {
      await api('/admin/survey/questions', {
        method: 'PUT',
        body: JSON.stringify({
          questions: cleaned.map((q) => ({
            id: q.id,
            position: q.position,
            text: q.text,
            options: q.options,
            active: q.active,
            allowMultiple: q.allowMultiple,
            version: q.version,
          })),
        }),
      })
      toast.success('Survey questions saved.')
      setEditing(false)
      await load()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Could not save survey.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Survey questions"
        description="Edit the live questionnaire that powers project suggestions."
        actions={
          <div className="flex flex-wrap gap-2">
            {!editing ? (
              <Button type="button" onClick={() => setEditing(true)}>
                Edit questions
              </Button>
            ) : (
              <>
                <Button type="button" variant="secondary" onClick={addQuestion}>
                  Add question
                </Button>
                <Button
                  type="button"
                  variant="tertiary"
                  onClick={() => {
                    setEditing(false)
                    setExpandedIndex(null)
                    void load()
                  }}
                >
                  Cancel
                </Button>
                <Button type="button" disabled={saving} onClick={() => void save()}>
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </>
            )}
          </div>
        }
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-8 text-ink-muted">Loading questions…</p>
      ) : questions.length === 0 ? (
        <p className="mt-8 text-ink-muted">
          No survey questions yet.{' '}
          {editing ? null : (
            <button
              type="button"
              className="font-semibold text-brand"
              onClick={() => {
                setEditing(true)
                addQuestion()
              }}
            >
              Add the first one
            </button>
          )}
        </p>
      ) : (
        <ol ref={listRef} className="mt-8 max-w-3xl space-y-4">
          {questions.map((q, index) => {
            const isExpanded = !editing
              ? false
              : expandedIndex === index
            const isNew = !q.id

            return (
              <li
                key={q.id ?? `new-${index}`}
                className={`rounded-lg border bg-surface transition-shadow ${
                  isNew && editing
                    ? 'border-brand/40 shadow-[0_0_0_2px_rgba(124,92,191,0.12)]'
                    : 'border-line'
                } ${editing ? '' : 'p-4 md:p-6'}`}
              >
                {editing && !isExpanded ? (
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left md:px-6 md:py-4"
                    onClick={() => setExpandedIndex(index)}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0 text-sm font-bold text-brand">
                        {index + 1}
                      </span>
                      <span className="truncate text-sm font-medium text-ink">
                        {q.text || '(untitled question)'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!q.active ? (
                        <Chip tone="neutral">Inactive</Chip>
                      ) : null}
                      <span className="text-xs text-ink-muted">
                        {q.options.length} option{q.options.length !== 1 ? 's' : ''}
                      </span>
                      <span className="text-ink-subtle" aria-hidden="true">▸</span>
                    </div>
                  </button>
                ) : editing && isExpanded ? (
                  <div className="space-y-3 p-4 md:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        Question {index + 1}
                        {isNew ? (
                          <span className="ml-2 text-xs font-normal text-brand">
                            New
                          </span>
                        ) : null}
                      </p>
                      <div className="flex items-center gap-3">
                        <Switch
                          checked={q.active}
                          onChange={(checked) =>
                            updateQuestion(index, { active: checked })
                          }
                          label="Active"
                          className="items-center gap-2"
                        />
                        <Button
                          type="button"
                          variant="tertiary"
                          className="!min-h-8 !px-2 !text-sm"
                          onClick={() => removeQuestion(index)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold text-ink">
                        Question text
                      </label>
                      <textarea
                        className="min-h-20 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                        value={q.text}
                        onChange={(e) =>
                          updateQuestion(index, { text: e.target.value })
                        }
                        rows={2}
                        autoFocus={isNew}
                      />
                    </div>
                    <div className="space-y-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">Options</p>
                        <p className="text-xs text-ink-muted">
                          Each field is one choice. Commas are allowed, for
                          example “Creating designs, stories, or presentations”.
                        </p>
                      </div>
                      {q.options.map((opt, optionIndex) => (
                        <div
                          key={`${q.id ?? 'new'}-${index}-opt-${optionIndex}`}
                          className="flex items-start gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <Input
                              label={`Option ${optionIndex + 1}`}
                              hideLabel
                              value={opt}
                              placeholder={`Option ${optionIndex + 1}`}
                              onChange={(e) =>
                                updateOption(index, optionIndex, e.target.value)
                              }
                            />
                          </div>
                          <Button
                            type="button"
                            variant="tertiary"
                            className="!min-h-11 !px-2 !text-sm"
                            disabled={q.options.length <= 2}
                            onClick={() => removeOption(index, optionIndex)}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="secondary"
                        className="!min-h-9 !px-3 !text-sm"
                        onClick={() => addOption(index)}
                      >
                        Add option
                      </Button>
                    </div>
                    <Switch
                      checked={q.allowMultiple}
                      onChange={(checked) =>
                        updateQuestion(index, { allowMultiple: checked })
                      }
                      label="Allow multiple answers"
                      description="Students can select more than one answer for this question."
                    />
                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        className="!min-h-8 !px-3 !text-sm"
                        onClick={() => setExpandedIndex(null)}
                      >
                        Done
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-ink">
                        {q.position}. {q.text}
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {q.allowMultiple ? (
                          <Chip tone="neutral">Multi-select</Chip>
                        ) : null}
                        <Chip tone={q.active ? 'success' : 'neutral'}>
                          {q.active ? 'Active' : 'Inactive'} · v{q.version}
                        </Chip>
                      </div>
                    </div>
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                      {q.options.filter(Boolean).map((opt, optionIndex) => (
                        <li key={`${q.id ?? q.position}-view-${optionIndex}`}>
                          {opt}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </AppShell>
  )
}
