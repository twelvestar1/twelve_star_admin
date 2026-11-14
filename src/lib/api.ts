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

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  })

  if (res.status === 204) {
    return undefined as T
  }

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text) as unknown
    } catch {
      if (!res.ok) {
        throw new ApiError(res.status, text || res.statusText)
      }
    }
  }

  if (!res.ok) {
    const body = data as ApiErrorBody | null
    const message =
      body?.error?.message ?? (typeof data === 'string' ? data : res.statusText)
    throw new ApiError(
      res.status,
      message || 'Request failed',
      body?.error?.code,
      body?.error?.requestId,
      body?.error?.fields,
    )
  }

  return data as T
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: Omit<RequestInit, 'body'> = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    method: options.method ?? 'POST',
    credentials: 'include',
    body: formData,
  })

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text) as unknown
    } catch {
      if (!res.ok) {
        throw new ApiError(res.status, text || res.statusText)
      }
    }
  }

  if (!res.ok) {
    const body = data as ApiErrorBody | null
    throw new ApiError(
      res.status,
      body?.error?.message ?? res.statusText,
      body?.error?.code,
      body?.error?.requestId,
      body?.error?.fields,
    )
  }

  return data as T
}
