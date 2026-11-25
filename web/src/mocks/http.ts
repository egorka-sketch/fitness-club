import { HttpResponse, type HttpResponseResolver } from 'msw/http'
import { fail, MockError } from './errors'

/*
 * Общие помощники для обработчиков запросов.
 */

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Обёртка над каждым обработчиком:
 *  - ждёт 200–500 мс, как настоящая сеть, чтобы на экране были видны скелетоны;
 *  - ловит MockError и отвечает в формате API: { error, code } с нужным статусом.
 */
export function handle(resolver: HttpResponseResolver): HttpResponseResolver {
  return async (info) => {
    await sleep(200 + Math.random() * 300)
    try {
      return await resolver(info)
    } catch (error) {
      if (error instanceof MockError) {
        return HttpResponse.json(
          { error: error.message, code: error.code },
          { status: error.status },
        )
      }
      console.error('[моки] ошибка в обработчике', error)
      return HttpResponse.json({ error: 'Внутренняя ошибка', code: 'internal' }, { status: 500 })
    }
  }
}

/** Тело запроса как JSON; битый JSON — это 400 */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    fail(400, 'validation_error', 'Некорректный JSON в теле запроса')
  }
}

/** Ответ 204 без тела */
export function noContent() {
  return new HttpResponse(null, { status: 204 })
}

/** Числовой id из пути: /api/sessions/:id */
export function idParam(value: unknown): number {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) fail(404, 'not_found', 'Не найдено')
  return id
}

/** Необязательный целочисленный параметр запроса: ?trainer_id=3 */
export function intQuery(url: URL, key: string): number | undefined {
  const raw = url.searchParams.get(key)
  if (raw === null || raw === '') return undefined
  const value = Number(raw)
  if (!Number.isInteger(value))
    fail(400, 'validation_error', `Параметр ${key} должен быть целым числом`)
  return value
}

/**
 * Пагинация по правилам api.md: limit от 1 до 100 (по умолчанию 20), offset не меньше 0.
 * Возвращает { items, total }, где total — размер всего списка до обрезки.
 */
export function paginate<T>(rows: T[], url: URL): { items: T[]; total: number } {
  const limit = intQuery(url, 'limit') ?? 20
  const offset = intQuery(url, 'offset') ?? 0
  if (limit < 1 || limit > 100) fail(400, 'validation_error', 'limit должен быть от 1 до 100')
  if (offset < 0) fail(400, 'validation_error', 'offset не может быть отрицательным')
  return { items: rows.slice(offset, offset + limit), total: rows.length }
}
