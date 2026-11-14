import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { DUMMY_SURVEY_QUESTIONS } from '../../data/dummy'
import { USE_DUMMY_DATA } from '../../lib/config'

export function AdminSurveyPage() {
  const questions = USE_DUMMY_DATA ? DUMMY_SURVEY_QUESTIONS : []

  return (
    <AppShell>
      <PageHeader
        title="Survey questions"
        description="Edit the anonymous questionnaire that powers project suggestions."
        actions={
          <Button type="button" variant="secondary" disabled>
            Save (API next)
          </Button>
        }
      />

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
              <Chip tone="success">Active</Chip>
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
              {q.options.map((opt) => (
                <li key={opt}>{opt}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </AppShell>
  )
}
