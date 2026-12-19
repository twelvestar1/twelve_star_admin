import { useSearchParams } from 'react-router-dom'
import { cn } from '../../lib/cn'

export type TabItem<K extends string> = {
  key: K
  label: string
  count?: number | null
}

/** Reads/writes the active tab from `?tab=` so links and refreshes keep it. */
export function useUrlTab<K extends string>(
  keys: readonly K[],
  fallback: K,
): [K, (key: K) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') as K | null
  const active = raw && keys.includes(raw) ? raw : fallback
  const setActive = (key: K) => {
    // Each tab owns its own list params; start clean on switch.
    const next = new URLSearchParams()
    if (key !== fallback) next.set('tab', key)
    setParams(next, { replace: true })
  }
  return [active, setActive]
}

export function Tabs<K extends string>({
  items,
  active,
  onChange,
  label,
}: {
  items: TabItem<K>[]
  active: K
  onChange: (key: K) => void
  label: string
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="mt-6 flex gap-1 overflow-x-auto border-b border-line scrollbar-thin"
    >
      {items.map((item) => {
        const selected = item.key === active
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.key)}
            className={cn(
              '-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors',
              selected
                ? 'border-brand text-brand'
                : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {item.label}
            {item.count != null ? (
              <span
                className={cn(
                  'inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs',
                  selected
                    ? 'bg-accent-subtle text-brand'
                    : 'bg-paper text-ink-muted',
                )}
              >
                {item.count.toLocaleString()}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
