import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { Input } from '../../components/ui/Input'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

type SurveyQuestion = {
  id?: string
  version: number
  position: number
  text: string
  options: string[]
  active: boolean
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

export function AdminSurveyPage() {
  const [questions, setQuestions] = useState<SurveyQuestion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)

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
          })),
        }
      })
      setQuestions(
        data.questions.map((q, i) => ({
          id: q.id,
          version: q.version ?? 1,
          position: q.position ?? i + 1,
          text: q.text,
          options: asOptions(q.options),
          active: q.active !== false,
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
    setQuestions((prev) => [
      ...prev,
      {
        position: prev.length + 1,
        text: '',
        options: ['Option A', 'Option B'],
        active: true,
        version: 1,
      },
    ])
  }

  function removeQuestion(index: number) {
    setQuestions((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((q, i) => ({ ...q, position: i + 1 })),
    )
  }

  async function save() {
    const cleaned = questions
      .map((q, i) => ({
        ...q,
        position: i + 1,
        text: q.text.trim(),
        options: q.options.map((o) => o.trim()).filter(Boolean),
      }))
      .filter((q) => q.text.length > 0)

    if (cleaned.length === 0) {
      toast.error('Add at least one question with text.')
      return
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
        <ol className="mt-8 max-w-3xl space-y-4">
          {questions.map((q, index) => (
            <li
              key={q.id ?? `new-${index}`}
              className="rounded-lg border border-line bg-surface p-4 md:p-6"
            >
              {editing ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">
                      Question {index + 1}
                    </p>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                        <input
                          type="checkbox"
                          checked={q.active}
                          onChange={(e) =>
                            updateQuestion(index, { active: e.target.checked })
                          }
                        />
                        Active
                      </label>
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
                    />
                  </div>
                  <Input
                    label="Options (comma-separated)"
                    value={q.options.join(', ')}
                    onChange={(e) =>
                      updateQuestion(index, {
                        options: e.target.value
                          .split(',')
                          .map((o) => o.trim())
                          .filter(Boolean),
                      })
                    }
                    helperText="Shown as choices on the public survey."
                  />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-ink">
                      {q.position}. {q.text}
                    </h2>
                    <Chip tone={q.active ? 'success' : 'neutral'}>
                      {q.active ? 'Active' : 'Inactive'} · v{q.version}
                    </Chip>
                  </div>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                    {q.options.map((opt) => (
                      <li key={opt}>{opt}</li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </AppShell>
  )
}
