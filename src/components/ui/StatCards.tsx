import type { Icon } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

export type StatTone =
  'brand' | 'teal' | 'info' | 'warning' | 'success' | 'danger' | 'neutral'

export type StatItem = {
  key: string
  label: string
  value: number | null | undefined
  icon: Icon
  tone: StatTone
  hint?: string
}

const toneClasses: Record<StatTone, string> = {
  brand: 'bg-accent-subtle text-brand',
  teal: 'bg-teal-subtle text-teal',
  info: 'bg-info-subtle text-info',
  warning: 'bg-warning-subtle text-warning',
  success: 'bg-success-subtle text-success',
  danger: 'bg-danger-subtle text-danger',
  neutral: 'bg-paper text-ink-muted',
}

const gridCols: Record<number, string> = {
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
}

/**
 * Summary counts above a table. Cards act as quick filters: selecting one
 * applies its filter, selecting the active card again clears it.
 */
export function StatCards({
  items,
  active,
  onSelect,
  label,
  loading,
}: {
  items: StatItem[]
  active?: string
  onSelect?: (key: string) => void
  label: string
  loading?: boolean
}) {
  if (!loading && items.every((item) => item.value == null)) return null
  return (
    <section
      aria-label={label}
      className={cn(
        '-mx-4 mt-6 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scrollbar-thin',
        'sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:pb-0',
        gridCols[items.length] ?? 'sm:grid-cols-4',
      )}
    >
      {items.map((item) => {
        const Icon = item.icon
        const selected = active === item.key
        const content = (
          <>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                {item.label}
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold text-ink md:text-3xl">
                {item.value == null ? (
                  loading ? (
                    <span className="inline-block h-7 w-12 animate-pulse rounded bg-line/60 align-middle" />
                  ) : (
                    '—'
                  )
                ) : (
                  item.value.toLocaleString()
                )}
              </p>
              {item.hint ? (
                <p className="mt-1 truncate text-xs text-ink-muted">
                  {item.hint}
                </p>
              ) : null}
            </div>
            <span
              className={cn(
                'hidden h-10 w-10 shrink-0 items-center justify-center rounded-md sm:inline-flex',
                toneClasses[item.tone],
              )}
            >
              <Icon className="h-5 w-5" weight="duotone" />
            </span>
          </>
        )
        const base =
          'flex min-w-[9.5rem] shrink-0 snap-start items-start justify-between gap-3 rounded-lg border bg-surface p-3 text-left sm:min-w-0 sm:p-4 md:p-5'
        return onSelect ? (
          <button
            key={item.key}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(item.key)}
            className={cn(
              base,
              'transition-colors hover:border-brand/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30',
              selected ? 'border-brand ring-1 ring-brand/30' : 'border-line',
            )}
          >
            {content}
          </button>
        ) : (
          <article key={item.key} className={cn(base, 'border-line')}>
            {content}
          </article>
        )
      })}
    </section>
  )
}
