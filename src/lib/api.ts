import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  setAuthTokens,
} from './sessionToken'

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1'

export type FieldErrors = Record<string, string>

export type ApiErrorBody = {
  error?: {
    code?: string
    message?: string
    requestId?: string
    fields?: FieldErrors
  }
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly requestId?: string
  readonly fields: FieldErrors

  constructor(
    status: number,
    message: string,
    code?: string,
    requestId?: string,
    fields?: FieldErrors,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.requestId = requestId
    this.fields = fields ?? {}
  }

  get hasFieldErrors(): boolean {
    return Object.keys(this.fields).length > 0
  }
}

export function getApiBaseUrl(): string {
  return API_BASE
}

type TokenEnvelope = {
  accessToken?: string
  refreshToken?: string
}

export function captureAuthTokens(data: unknown) {
  if (!data || typeof data !== 'object') return
  const env = data as TokenEnvelope
  if (typeof env.accessToken === 'string' || typeof env.refreshToken === 'string') {
    setAuthTokens({
      accessToken: env.accessToken,
      refreshToken: env.refreshToken,
    })
  }
}

let refreshInFlight: Promise<boolean> | null = null

async function tryRefreshAccessToken(): Promise<boolean> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (!res.ok) {
        clearAuthTokens()
        return false
      }
      const data = (await res.json()) as TokenEnvelope
      captureAuthTokens(data)
      return Boolean(getAccessToken())
    } catch {
      clearAuthTokens()
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

function withAuthHeaders(headers: Headers) {
  const token = getAccessToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

function throwApiError(status: number, data: unknown, fallback: string): never {
  const body = data as ApiErrorBody | null
  const message =
    body?.error?.message ??
    (typeof data === 'string' ? data : fallback)
  throw new ApiError(
    status,
    message || 'Request failed',
    body?.error?.code,
    body?.error?.requestId,
    body?.error?.fields,
  )
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
  didRefresh = false,
): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  withAuthHeaders(headers)

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (res.status === 204) {
    return undefined as T
  }

  const data = await parseJson(res)

  if (
    res.status === 401 &&
    !didRefresh &&
    path !== '/auth/login' &&
    path !== '/auth/refresh' &&
    path !== '/auth/register'
  ) {
    const ok = await tryRefreshAccessToken()
    if (ok) return api<T>(path, options, true)
    clearAuthTokens()
  }

  if (!res.ok) {
    if (res.status === 401) clearAuthTokens()
    throwApiError(res.status, data, res.statusText)
  }

  captureAuthTokens(data)
  return data as T
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: Omit<RequestInit, 'body'> = {},
  didRefresh = false,
): Promise<T> {
  const headers = new Headers(options.headers)
  withAuthHeaders(headers)

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    method: options.method ?? 'POST',
    headers,
    body: formData,
  })

  const data = await parseJson(res)

  if (res.status === 401 && !didRefresh) {
    const ok = await tryRefreshAccessToken()
    if (ok) return apiUpload<T>(path, formData, options, true)
    clearAuthTokens()
  }

  if (!res.ok) {
    if (res.status === 401) clearAuthTokens()
    throwApiError(res.status, data, res.statusText)
  }

  captureAuthTokens(data)
  return data as T
}
