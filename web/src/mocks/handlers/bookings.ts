import { http, HttpResponse } from 'msw/http'
import { cancelBooking, createBooking, requireRole, toBooking } from '../db'
import { handle, idParam } from '../http'

// api.md, раздел 5
export const bookingHandlers = [
  // Запись на занятие — правило 1
  http.post(
    '/api/sessions/:id/bookings',
    handle(({ params }) => {
      const user = requireRole('client')
      const booking = createBooking(user, idParam(params.id))
      return HttpResponse.json(toBooking(booking, user), { status: 201 })
    }),
  ),

  // Отмена своей записи — правило 2
  http.post(
    '/api/bookings/:id/cancel',
    handle(({ params }) => {
      const user = requireRole('client')
      return HttpResponse.json(toBooking(cancelBooking(user, idParam(params.id)), user))
    }),
  ),
]
