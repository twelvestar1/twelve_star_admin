import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from './api'

export type Pagination = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

/** URL marker for "no filter" when the filter has a non-empty default. */
const ALL = 'any'

type Options = {
  /** Stable cache key prefix, e.g. ['admin', 'users']. */
  queryKey: readonly unknown[]
  endpoint: string
  /** Response property holding the rows, e.g. 'users'. */
  itemsKey: string
  /** Filter names read from / written to the URL (e.g. ['role', 'status']). */
  filterKeys?: readonly string[]
  /** Defaults applied when the URL has no value for a filter. */
  filterDefaults?: Record<string, string>
  /** Fixed query params sent on every request (e.g. { flow: 'student' }). */
  fixedParams?: Record<string, string>
  /** Prefix for URL params so several lists can share one page. */
  paramPrefix?: string
  defaultPageSize?: number
  enabled?: boolean
}

export type PaginatedList<T> = {
  items: T[]
  pagination: Pagination
  /** Full response, for extra fields such as counts. */
  raw: Record<string, unknown> | undefined
  isLoading: boolean
  isFetching: boolean
  error: unknown
  dataUpdatedAt: number
  refresh: () => Promise<unknown>
  search: string
  setSearch: (value: string) => void
  filters: Record<string, string>
  setFilter: (key: string, value: string) => void
  /** Replace several filters at once; keys left out are reset to their defaults. */
  setFilters: (values: Record<string, string>) => void
  setPage: (page: number) => void
  setPageSize: (size: number) => void
}

export function usePaginatedList<T>(opts: Options): PaginatedList<T> {
  const {
    queryKey,
    endpoint,
    itemsKey,
    filterKeys = [],
    filterDefaults = {},
    fixedParams,
    paramPrefix = '',
    defaultPageSize = 20,
    enabled = true,
  } = opts
  const [params, setParams] = useSearchParams()
  const p = (name: string) => `${paramPrefix}${name}`

  const page = Math.max(Number(params.get(p('page'))) || 1, 1)
  const pageSizeParam = Number(params.get(p('pageSize')))
  const pageSize = PAGE_SIZE_OPTIONS.includes(
    pageSizeParam as (typeof PAGE_SIZE_OPTIONS)[number],
  )
    ? pageSizeParam
    : defaultPageSize
  const q = params.get(p('q')) ?? ''

  const filters: Record<string, string> = {}
  for (const key of filterKeys) {
    const value = params.get(p(key)) ?? filterDefaults[key] ?? ''
    filters[key] = value === ALL ? '' : value
  }

  const [search, setSearchState] = useState(q)
  useEffect(() => {
    setSearchState(q)
  }, [q])

  function update(patch: Record<string, string | null>, resetPage = true) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(patch)) {
          const full = p(key)
          if (value == null || value === '') next.delete(full)
          else next.set(full, value)
        }
        if (resetPage && !('page' in patch)) next.delete(p('page'))
        return next
      },
      { replace: true },
    )
  }

  useEffect(() => {
    if (search === q) return
    const t = window.setTimeout(() => update({ q: search.trim() || null }), 350)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const requestParams = new URLSearchParams({
    ...fixedParams,
    page: String(page),
    pageSize: String(pageSize),
  })
  if (q.trim()) requestParams.set('q', q.trim())
  for (const [key, value] of Object.entries(filters)) {
    if (value) requestParams.set(key, value)
  }
  const url = `${endpoint}?${requestParams.toString()}`

  const query = useQuery({
    queryKey: [...queryKey, url],
    queryFn: () => api<Record<string, unknown>>(url),
    placeholderData: keepPreviousData,
    enabled,
  })

  const raw = query.data
  const allItems = (raw?.[itemsKey] as T[] | undefined) ?? []
  const serverPagination = raw?.pagination as Pagination | undefined

  // Older API builds return the whole list; page it locally until deployed.
  const items = serverPagination
    ? allItems
    : allItems.slice((page - 1) * pageSize, page * pageSize)
  const pagination: Pagination = serverPagination ?? {
    page,
    pageSize,
    total: allItems.length,
    totalPages: Math.max(Math.ceil(allItems.length / pageSize), 1),
  }

  useEffect(() => {
    if (raw && page > pagination.totalPages) {
      update({ page: pagination.totalPages > 1 ? String(pagination.totalPages) : null }, false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, page, pagination.totalPages])

  const toParam = (key: string, value: string) =>
    value === (filterDefaults[key] ?? '') ? null : value === '' ? ALL : value

  return {
    items,
    pagination,
    raw,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    dataUpdatedAt: query.dataUpdatedAt,
    refresh: () => query.refetch(),
    search,
    setSearch: setSearchState,
    filters,
    setFilter: (key, value) => update({ [key]: toParam(key, value) }),
    setFilters: (values) =>
      update(
        Object.fromEntries(
          filterKeys.map((key) => [
            key,
            toParam(key, values[key] ?? filterDefaults[key] ?? ''),
          ]),
        ),
      ),
    setPage: (next) =>
      update({ page: next > 1 ? String(next) : null }, false),
    setPageSize: (size) =>
      update({ pageSize: size === defaultPageSize ? null : String(size) }),
  }
}
