import type { ApiError } from '@/types'
import { getCsrfToken } from '@/lib/csrf'

const DEFAULT_HEADERS: HeadersInit = {
  Accept: 'application/json',
}

function withAuthHeaders(headers: Headers, method: string): void {
  const m = method.toUpperCase()
  if (m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') {
    const csrf = getCsrfToken()
    if (csrf && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrf)
    }
  }
}

export class ApiRequestError extends Error {
  status: number
  fieldErrors?: Record<string, string>
  retryAfter?: number

  constructor(
    message: string,
    status: number,
    options?: { fieldErrors?: Record<string, string>; retryAfter?: number },
  ) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.fieldErrors = options?.fieldErrors
    this.retryAfter = options?.retryAfter
  }
}

export interface CreateRecipeResult {
  slug: string
}

type EnvelopeError = string | Record<string, string>

interface CreateRecipeEnvelope {
  data: CreateRecipeResult | null
  error: EnvelopeError | null
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiError
    if (typeof data?.error === 'string') return data.error
  } catch {
    // ignore JSON parse errors
  }
  return `İstek başarısız (${response.status})`
}

function messageFromEnvelopeError(error: EnvelopeError | null | undefined): string {
  if (!error) return 'İstek başarısız'
  if (typeof error === 'string') return error
  const first = Object.values(error)[0]
  return first ?? 'Doğrulama başarısız'
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  for (const [key, value] of Object.entries(DEFAULT_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value)
  }

  const method = (options.method ?? 'GET').toString()
  withAuthHeaders(headers, method)

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    throw new ApiRequestError(await parseError(response), response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, { method: 'GET', ...init })
}

export function apiPostJson<T>(path: string, body: unknown): Promise<T> {
  return apiRequestEnvelopeAware<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Envelope veya düz JSON; Retry-After ve alan hatalarını yakalar */
export async function apiRequestEnvelopeAware<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  for (const [key, value] of Object.entries(DEFAULT_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value)
  }

  const method = (options.method ?? 'GET').toString()
  withAuthHeaders(headers, method)

  let response: Response
  try {
    response = await fetch(path, {
      ...options,
      headers,
      credentials: 'include',
    })
  } catch {
    throw new ApiRequestError('Ağ hatası. Bağlantınızı kontrol edin.', 0)
  }

  const retryHeader = response.headers.get('Retry-After')
  const retryAfter = retryHeader ? Number.parseInt(retryHeader, 10) : undefined

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const envelope = payload as { error?: EnvelopeError; data?: unknown } | null
    const errorPayload = envelope?.error
    const fieldErrors =
      errorPayload && typeof errorPayload === 'object' ? errorPayload : undefined
    let message = messageFromEnvelopeError(errorPayload)
    if (response.status === 429) {
      message = message || 'Çok fazla istek. Lütfen daha sonra tekrar dene.'
    }
    if (!message) message = `İstek başarısız (${response.status})`
    throw new ApiRequestError(message, response.status, {
      fieldErrors,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
    })
  }

  if (response.status === 204) {
    return undefined as T
  }

  return payload as T
}

interface DeleteRecipeEnvelope {
  data: { deleted: true } | null
  error: EnvelopeError | null
}

export interface RecipeUploadOptions {
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

export type CreateRecipeUploadOptions = RecipeUploadOptions

function rejectXhrEnvelope(
  status: number,
  body: { error?: EnvelopeError | null } | null,
  xhr: XMLHttpRequest,
  reject: (reason: unknown) => void,
): void {
  const retryHeader = xhr.getResponseHeader('Retry-After')
  const retryAfter = retryHeader ? Number.parseInt(retryHeader, 10) : undefined
  const errorPayload = body?.error ?? null
  const fieldErrors =
    errorPayload && typeof errorPayload === 'object' ? errorPayload : undefined

  let message = messageFromEnvelopeError(errorPayload)
  if (status === 413) message = 'Dosya çok büyük'
  if (status === 429) {
    if (retryAfter && Number.isFinite(retryAfter)) {
      message = `Çok fazla deneme, ${retryAfter} saniye sonra tekrar dene`
    } else {
      message = 'Çok fazla deneme, bir süre sonra tekrar dene'
    }
  }
  if (!message) message = `İstek başarısız (${status})`

  reject(
    new ApiRequestError(message, status || 0, {
      fieldErrors,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
    }),
  )
}

function sendMultipartXhr<T>(
  method: string,
  url: string,
  formData: FormData,
  options: RecipeUploadOptions,
  parseOk: (status: number, body: unknown) => T | null,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    xhr.withCredentials = true
    xhr.setRequestHeader('Accept', 'application/json')
    const csrf = getCsrfToken()
    if (csrf) {
      xhr.setRequestHeader('X-CSRF-Token', csrf)
    }
    xhr.responseType = 'json'

    const onAbort = () => {
      xhr.abort()
    }
    options.signal?.addEventListener('abort', onAbort)

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !options.onProgress) return
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100))
      options.onProgress(percent)
    }

    xhr.onload = () => {
      options.signal?.removeEventListener('abort', onAbort)
      const status = xhr.status
      const body = xhr.response ?? null
      const parsed = parseOk(status, body)
      if (parsed !== null) {
        options.onProgress?.(100)
        resolve(parsed)
        return
      }
      rejectXhrEnvelope(status, body as { error?: EnvelopeError | null }, xhr, reject)
    }

    xhr.onerror = () => {
      options.signal?.removeEventListener('abort', onAbort)
      reject(new ApiRequestError('Ağ hatası. Bağlantınızı kontrol edin.', 0))
    }

    xhr.onabort = () => {
      options.signal?.removeEventListener('abort', onAbort)
      reject(new ApiRequestError('Yükleme iptal edildi.', 0))
    }

    xhr.send(formData)
  })
}

/** Multipart tarif oluşturma — XHR ile yükleme ilerlemesi */
export function createRecipe(
  formData: FormData,
  options: CreateRecipeUploadOptions = {},
): Promise<CreateRecipeResult> {
  return sendMultipartXhr('POST', '/api/recipes', formData, options, (status, body) => {
    const envelope = body as CreateRecipeEnvelope | null
    if (status >= 200 && status < 300 && envelope?.data && envelope.error === null) {
      return envelope.data
    }
    return null
  })
}

/** Multipart tarif güncelleme — XHR ilerleme; sahip oturumu gerekir */
export function updateRecipe(
  slug: string,
  formData: FormData,
  options: RecipeUploadOptions = {},
): Promise<import('@/types').Recipe> {
  return sendMultipartXhr(
    'POST',
    `/api/recipes/${encodeURIComponent(slug)}/edit`,
    formData,
    options,
    (status, body) => {
      if (status >= 200 && status < 300 && body && typeof body === 'object' && 'slug' in body) {
        return body as import('@/types').Recipe
      }
      return null
    },
  )
}

export async function deleteRecipe(slug: string): Promise<void> {
  const payload = await apiRequestEnvelopeAware<DeleteRecipeEnvelope>(
    `/api/recipes/${encodeURIComponent(slug)}`,
    {
      method: 'DELETE',
    },
  )
  if (!payload?.data?.deleted) {
    throw new ApiRequestError('Silme başarısız.', 500)
  }
}
