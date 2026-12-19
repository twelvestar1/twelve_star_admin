import { useState, type ReactNode } from 'react'
import {
  ArrowClockwiseIcon,
  CaretLeftIcon,
  CaretRightIcon,
  MagnifyingGlassIcon,
  WarningCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { ApiError } from '../../lib/api'
import { cn } from '../../lib/cn'
import {
  PAGE_SIZE_OPTIONS,
  type PaginatedList,
  type Pagination,
} from '../../lib/usePaginatedList'
import { ActionMenu, type RowAction } from './ActionMenu'

export type Column<T> = {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
  /** Hide the column on narrow screens. */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl'
}

const hideClasses = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
} as const

type DataTableProps<T> = {
  list: PaginatedList<T>
  columns: Column<T>[]
  rowKey: (row: T) => string
  actions?: (row: T) => RowAction[]
  searchPlaceholder?: string
  /** Filter controls rendered next to the search box. */
  filters?: ReactNode
  /** Extra buttons on the right of the toolbar (e.g. "New"). */
  toolbarActions?: ReactNode
  emptyMessage?: string
  /** Plural noun for the footer, e.g. "users". */
  itemLabel?: string
  className?: string
}

export function DataTable<T>({
  list,
  columns,
  rowKey,
  actions,
  searchPlaceholder = 'Search…',
  filters,
  toolbarActions,
  emptyMessage = 'Nothing to show yet.',
  itemLabel = 'results',
  className,
}: DataTableProps<T>) {
  const colCount = columns.length + (actions ? 1 : 0)
  const hasFilters = Boolean(list.search) || Object.values(list.filters).some(Boolean)
  const errorMessage = list.error
    ? list.error instanceof ApiError
      ? list.error.message
      : 'Could not load this table.'
    : null

  return (
    <section className={cn('mt-6', className)}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchBox
            value={list.search}
            onChange={list.setSearch}
            placeholder={searchPlaceholder}
          />
          {filters}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2">
          <RefreshButton
            fetching={list.isFetching}
            updatedAt={list.dataUpdatedAt}
            onRefresh={() => void list.refresh()}
          />
          {toolbarActions}
        </div>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-lg border border-line bg-surface">
        {list.isFetching && !list.isLoading ? (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-accent-subtle"
          >
            <div className="h-full w-1/3 animate-[tableProgress_1s_ease-in-out_infinite] bg-brand" />
          </div>
        ) : null}
        <div className="overflow-x-auto scrollbar-thin">
          <table
            className="min-w-full text-left text-sm"
            aria-busy={list.isFetching || undefined}
          >
            <thead className="border-b border-line bg-paper text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      'whitespace-nowrap px-4 py-3',
                      col.hideBelow && hideClasses[col.hideBelow],
                      col.className,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
                {actions ? (
                  <th
                    scope="col"
                    className="sticky right-0 w-14 bg-paper px-2 py-3 text-right"
                  >
                    <span className="sr-only">Actions</span>
                    <span aria-hidden="true">Action</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {list.isLoading ? (
                Array.from({ length: Math.min(list.pagination.pageSize, 6) }).map(
                  (_, i) => (
                    <tr key={i} className="border-b border-line last:border-0">
                      {Array.from({ length: colCount }).map((__, j) => (
                        <td key={j} className="px-4 py-4">
                          <div className="h-3.5 w-full max-w-[10rem] animate-pulse rounded bg-paper" />
                        </td>
                      ))}
                    </tr>
                  ),
                )
              ) : errorMessage && list.items.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className="px-4 py-10 text-center">
                    <WarningCircleIcon
                      className="mx-auto h-6 w-6 text-danger"
                      weight="duotone"
                    />
                    <p className="mt-2 text-sm text-danger" role="alert">
                      {errorMessage}
                    </p>
                    <button
                      type="button"
                      onClick={() => void list.refresh()}
                      className="mt-3 text-sm font-semibold text-brand hover:underline"
                    >
                      Try again
                    </button>
                  </td>
                </tr>
              ) : list.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={colCount}
                    className="px-4 py-10 text-center text-sm text-ink-muted"
                  >
                    {hasFilters
                      ? 'No results match your search or filters.'
                      : emptyMessage}
                  </td>
                </tr>
              ) : (
                list.items.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="group border-b border-line align-top transition-colors last:border-0 hover:bg-paper/60"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3',
                          col.hideBelow && hideClasses[col.hideBelow],
                          col.className,
                        )}
                      >
                        {col.cell(row)}
                      </td>
                    ))}
                    {actions ? (
                      <td className="sticky right-0 bg-surface px-2 py-2 text-right group-hover:bg-paper">
                        <ActionMenu actions={actions(row)} />
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {errorMessage && list.items.length > 0 ? (
          <p
            className="border-t border-line bg-danger-subtle px-4 py-2 text-xs text-danger"
            role="alert"
          >
            {errorMessage} Showing the last loaded data.
          </p>
        ) : null}
        <PaginationBar
          pagination={list.pagination}
          itemLabel={itemLabel}
          onPage={list.setPage}
          onPageSize={list.setPageSize}
        />
      </div>
    </section>
  )
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <MagnifyingGlassIcon
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
        weight="bold"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-10 w-full rounded-md border border-line bg-surface pl-9 pr-9 text-sm text-ink placeholder:text-ink-subtle focus-visible:border-brand/40 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-ink-subtle hover:bg-paper hover:text-ink"
        >
          <XIcon className="h-3.5 w-3.5" weight="bold" />
        </button>
      ) : null}
    </label>
  )
}

function RefreshButton({
  fetching,
  updatedAt,
  onRefresh,
}: {
  fetching: boolean
  updatedAt: number
  onRefresh: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      {updatedAt ? (
        <span className="hidden text-xs text-ink-subtle sm:inline">
          Updated{' '}
          {new Date(updatedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ) : null}
      <button
        type="button"
        onClick={onRefresh}
        disabled={fetching}
        aria-label="Refresh table"
        title="Refresh"
        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface text-ink-muted transition-colors hover:border-brand/40 hover:bg-accent-subtle hover:text-brand disabled:cursor-wait"
      >
        <ArrowClockwiseIcon
          className={cn('h-4.5 w-4.5', fetching && 'animate-spin')}
          weight="bold"
        />
      </button>
    </div>
  )
}

function pageWindow(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, total, current - 1, current, current + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push('gap')
    out.push(sorted[i])
  }
  return out
}

function PaginationBar({
  pagination,
  itemLabel,
  onPage,
  onPageSize,
}: {
  pagination: Pagination
  itemLabel: string
  onPage: (page: number) => void
  onPageSize: (size: number) => void
}) {
  const { page, pageSize, total, totalPages } = pagination
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const navButton =
    'inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="flex flex-col gap-3 border-t border-line bg-paper/50 px-4 py-3 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p>
          Showing{' '}
          <span className="font-semibold text-ink">
            {from}–{to}
          </span>{' '}
          of <span className="font-semibold text-ink">{total.toLocaleString()}</span>{' '}
          {itemLabel}
        </p>
        <label className="flex items-center gap-2">
          <span>Rows</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-8 rounded-md border border-line bg-surface px-2 text-sm text-ink"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
      <nav aria-label="Pagination" className="flex items-center gap-1">
        <button
          type="button"
          className={cn(navButton, 'text-ink hover:bg-surface')}
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <CaretLeftIcon className="h-4 w-4" weight="bold" />
        </button>
        {pageWindow(page, totalPages).map((p, i) =>
          p === 'gap' ? (
            <span key={`gap-${i}`} className="px-1 text-ink-subtle">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(
                navButton,
                p === page
                  ? 'bg-brand text-white'
                  : 'text-ink hover:bg-surface',
              )}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          className={cn(navButton, 'text-ink hover:bg-surface')}
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <CaretRightIcon className="h-4 w-4" weight="bold" />
        </button>
      </nav>
    </div>
  )
}

/** Compact labelled select for table toolbars. */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="shrink-0 font-semibold text-ink-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'min-h-10 w-full rounded-md border bg-surface px-3 text-sm text-ink sm:w-auto',
          value ? 'border-brand/45' : 'border-line',
        )}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Long text that stays two lines tall in a row until expanded. */
export function ExpandableText({
  text,
  className,
}: {
  text: string | null | undefined
  className?: string
}) {
  const [expanded, setExpanded] = useState(false)
  if (!text) return <span className="text-ink-subtle">—</span>
  const long = text.length > 90
  return (
    <div className={cn('max-w-xs', className)}>
      <p
        className={cn(
          'whitespace-pre-line break-words text-ink-muted',
          !expanded && long && 'line-clamp-2',
        )}
      >
        {text}
      </p>
      {long ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-0.5 text-xs font-semibold text-brand hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      ) : null}
    </div>
  )
}

/** Two-line cell: bold primary text with a muted secondary line. */
export function CellStack({
  primary,
  secondary,
}: {
  primary: ReactNode
  secondary?: ReactNode
}) {
  return (
    <div className="min-w-0">
      <div className="font-medium text-ink">{primary}</div>
      {secondary ? (
        <div className="mt-0.5 break-all text-xs text-ink-muted">{secondary}</div>
      ) : null}
    </div>
  )
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return withTime
    ? d.toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : d.toLocaleDateString([], { dateStyle: 'medium' })
}
