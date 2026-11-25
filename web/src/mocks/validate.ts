import { fail } from './errors'

/*
 * Проверка тел запросов в моках. Настоящий сервер делает то же самое и отвечает
 * 400 validation_error с понятным сообщением — моки повторяют это поведение.
 */

type Body = Record<string, unknown>

/** Тело запроса должно быть JSON-объектом */
export function asObject(value: unknown): Body {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(400, 'validation_error', 'Некорректный JSON в теле запроса')
  }
  return value as Body
}

/** Обязательная строка */
export function text(body: Body, key: string, label: string, max = 200): string {
  const value = body[key]
  if (typeof value !== 'string' || value.trim() === '') {
    fail(400, 'validation_error', `Заполните поле «${label}»`)
  }
  const trimmed = value.trim()
  if (trimmed.length > max) {
    fail(400, 'validation_error', `Поле «${label}» длиннее ${max} символов`)
  }
  return trimmed
}

/** Целое число в диапазоне */
export function integer(body: Body, key: string, label: string, min: number, max: number): number {
  const value = body[key]
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    fail(400, 'validation_error', `Поле «${label}»: целое число от ${min} до ${max}`)
  }
  return value
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Проверяет, что строка — настоящая дата "YYYY-MM-DD" (а не, скажем, 2026-02-31) */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function date(body: Body, key: string, label: string): string {
  const value = body[key]
  if (!isDateKey(value)) fail(400, 'validation_error', `Поле «${label}»: дата в формате ГГГГ-ММ-ДД`)
  return value
}

/** Дата и время в RFC 3339 */
export function dateTime(body: Body, key: string, label: string): string {
  const value = body[key]
  if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) {
    fail(400, 'validation_error', `Поле «${label}»: дата и время в формате RFC 3339`)
  }
  return value
}

export function email(body: Body, key = 'email'): string {
  const value = text(body, key, 'Email', 120).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    fail(400, 'validation_error', 'Некорректный email')
  }
  return value
}

/** Телефон необязателен; если указан — строго +7XXXXXXXXXX */
export function phone(body: Body, key = 'phone'): string | null {
  const value = body[key]
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || !/^\+7\d{10}$/.test(value)) {
    fail(400, 'validation_error', 'Телефон в формате +7XXXXXXXXXX')
  }
  return value
}

/** Правило 7 из api.md: пароль не короче 8 символов */
export function password(body: Body, key: string, label = 'Пароль'): string {
  const value = body[key]
  if (typeof value !== 'string' || value.length < 8) {
    fail(400, 'validation_error', `${label} не короче 8 символов`)
  }
  return value
}
