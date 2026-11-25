import { http, HttpResponse } from 'msw/http'
import { handle } from '../http'
import { authHandlers } from './auth'
import { bookingHandlers } from './bookings'
import { classTypeHandlers } from './classTypes'
import { meHandlers } from './me'
import { sessionHandlers } from './sessions'
import { tariffHandlers } from './tariffs'
import { trainerHandlers } from './trainers'

/*
 * Все обработчики мок-сервера: по файлу на группу эндпоинтов из api.md.
 * MSW идёт по списку сверху вниз и отвечает первым подходящим обработчиком.
 */
export const handlers = [
  ...authHandlers,
  ...classTypeHandlers,
  ...trainerHandlers,
  ...tariffHandlers,
  ...sessionHandlers,
  ...meHandlers,
  ...bookingHandlers,

  // Последним — «всё остальное под /api»: эндпоинт ещё не описан в моках.
  // Отвечаем 404 в формате API, иначе запрос ушёл бы через прокси Vite на выключенный Go-сервер.
  http.all(
    '/api/*',
    handle(() =>
      HttpResponse.json({ error: 'Эндпоинт не найден', code: 'not_found' }, { status: 404 }),
    ),
  ),
]
