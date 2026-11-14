import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { ApiError, api } from '../../lib/api'

type SurveyQuestion = {
  id: string
  version: number
  position: number
  text: string
  options: string[] | unknown
}

function asOptions(options: SurveyQuestion['options']): string[] {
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

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api<{ questions: SurveyQuestion[] }>(
        '/survey/questions',
      )
      setQuestions(data.questions)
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

  return (
    <AppShell>
      <PageHeader
        title="Survey questions"
        description="Live questionnaire that powers project suggestions. Editing/save UI ships in a follow-up."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-8 text-ink-muted">Loading questions…</p>
      ) : questions.length === 0 ? (
        <p className="mt-8 text-ink-muted">No active survey questions yet.</p>
      ) : (
        <ol className="mt-8 max-w-3xl space-y-4">
          {questions.map((q) => (
            <li
              key={q.id}
              className="rounded-lg border border-line bg-surface p-4 md:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">
                  {q.position}. {q.text}
                </h2>
                <Chip tone="success">Active · v{q.version}</Chip>
              </div>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {asOptions(q.options).map((opt) => (
                  <li key={opt}>{opt}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </AppShell>
  )
}
