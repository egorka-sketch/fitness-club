import { http, HttpResponse } from 'msw/http'
import type { SessionBody } from '@/api/types'
import { diffDays } from '@/lib/dates'
import {
  cancelSession,
  createSession,
  getCurrentUser,
  listSessions,
  requireRole,
  toSession,
} from '../db'
import { fail } from '../errors'
import { handle, idParam, intQuery, readJson } from '../http'
import * as v from '../validate'

function parseBody(raw: unknown): SessionBody {
  const body = v.asObject(raw)
  return {
    class_type_id: v.integer(body, 'class_type_id', 'Вид занятий', 1, Number.MAX_SAFE_INTEGER),
    trainer_id: v.integer(body, 'trainer_id', 'Тренер', 1, Number.MAX_SAFE_INTEGER),
    starts_at: v.dateTime(body, 'starts_at', 'Начало'),
    room: v.text(body, 'room', 'Зал', 40),
    capacity: v.integer(body, 'capacity', 'Вместимость', 1, 100),
  }
}

/** Обязательная дата из параметров запроса: ?from=2026-11-16 */
function dateQuery(url: URL, key: string): string {
  const value = url.searchParams.get(key)
  if (!v.isDateKey(value)) {
    fail(400, 'validation_error', `Параметр ${key} обязателен: дата в формате ГГГГ-ММ-ДД`)
  }
  return value
}

// api.md, раздел 5
export const sessionHandlers = [
  // Расписание за период. Отменённые занятия отдаются только с include_cancelled=true
  http.get(
    '/api/sessions',
    handle(({ request }) => {
      const url = new URL(request.url)
      const from = dateQuery(url, 'from')
      const to = dateQuery(url, 'to')
      if (to < from) fail(400, 'validation_error', 'Параметр to не может быть раньше from')
      if (diffDays(from, to) > 30) {
        fail(400, 'validation_error', 'Диапазон дат не больше 31 дня')
      }

      const viewer = getCurrentUser()
      const items = listSessions({
        from,
        to,
        classTypeId: intQuery(url, 'class_type_id'),
        trainerId: intQuery(url, 'trainer_id'),
        includeCancelled: url.searchParams.get('include_cancelled') === 'true',
      }).map((session) => toSession(session, viewer))

      return HttpResponse.json({ items, total: items.length })
    }),
  ),

  // 409 trainer_busy / room_busy, если тренер или зал в это время заняты (правило 5)
  http.post(
    '/api/sessions',
    handle(async ({ request }) => {
      const admin = requireRole('admin')
      const session = createSession(parseBody(await readJson(request)))
      return HttpResponse.json(toSession(session, admin), { status: 201 })
    }),
  ),

  // Отмена занятия: записи клиентов отменяются, посещения возвращаются (правило 3)
  http.post(
    '/api/sessions/:id/cancel',
    handle(({ params }) => {
      const admin = requireRole('admin')
      return HttpResponse.json(toSession(cancelSession(idParam(params.id)), admin))
    }),
  ),
]
