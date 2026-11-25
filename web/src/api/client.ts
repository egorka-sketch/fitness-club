import type { ApiErrorBody, ErrorCode } from './types'

/*
 * Единственное место, где фронт вызывает fetch (docs/frontend-plan.md, раздел 6.1).
 * Все функции из соседних файлов (auth.ts, sessions.ts…) ходят в API через request().
 */

/** Ошибка API: HTTP-статус, машинный код из api.md и сообщение на русском */
export class ApiError extends Error {
  status: number
  code: ErrorCode

  constructor(status: number, code: ErrorCode, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** Проверка «это ошибка API (и, если указан код, именно с таким кодом)?» */
export function isApiError(error: unknown, code?: ErrorCode): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code)
}

/*
 * Что делать, когда сервер ответил 401 на обычный запрос (сессия истекла).
 * client.ts ничего не знает про роутер и кэш, поэтому обработчик ему передают снаружи —
 * это делает main.tsx при запуске приложения.
 */
let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler
}

type QueryValue = string | number | boolean | null | undefined

/** { from: '2026-11-16', trainer_id: undefined } → "?from=2026-11-16" (пустые значения пропускаем) */
export function toQuery(params: object | undefined): string {
  if (!params) return ''
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params) as Array<[string, QueryValue]>) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin', // cookie с JWT браузер отправит сам
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    // fetch бросает исключение, только если запрос не дошёл до сервера
    throw new ApiError(0, 'network', 'Нет связи с сервером')
  }

  // 204 No Content: тела нет, возвращать нечего
  if (res.status === 204) return undefined as T

  // Если вместо JSON пришло что-то другое (например, HTML-страница ошибки), data будет null
  const data: unknown = await res.json().catch(() => null)

  if (!res.ok) {
    const errorBody = data as Partial<ApiErrorBody> | null
    const error = new ApiError(
      res.status,
      errorBody?.code ?? 'internal',
      errorBody?.error ?? 'Ошибка сервера',
    )
    // 401 на /auth/* — обычная ситуация («гость» или неверный пароль), её разбирают на месте.
    // 401 на остальных запросах значит, что сессия закончилась: отправляем на страницу входа.
    // Смотрим ещё и на code: смена пароля (PUT /me/password) тоже отвечает 401, но с кодом
    // invalid_credentials — «старый пароль неверный». Выкидывать из кабинета за это нельзя.
    const sessionExpired = res.status === 401 && error.code === 'unauthorized'
    if (sessionExpired && !path.startsWith('/auth/')) onUnauthorized?.()
    throw error
  }

  return data as T
}

// Короткие обёртки, чтобы в остальных файлах запросы читались в одну строку
export const api = {
  get: <T>(path: string, params?: object) => request<T>('GET', path + toQuery(params)),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}
