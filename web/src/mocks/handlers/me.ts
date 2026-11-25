import { http, HttpResponse } from 'msw/http'
import {
  createMembership,
  listUserBookings,
  listUserMemberships,
  requireRole,
  toBooking,
  toMembership,
} from '../db'
import { fail } from '../errors'
import { handle, paginate, readJson } from '../http'
import * as v from '../validate'

// api.md, раздел 5 — всё, что относится к вошедшему пользователю
export const meHandlers = [
  http.get(
    '/api/me/memberships',
    handle(() => {
      const user = requireRole('client')
      const items = listUserMemberships(user.id).map(toMembership)
      return HttpResponse.json({ items, total: items.length })
    }),
  ),

  // Покупка абонемента (правило 6): начинается сегодня
  http.post(
    '/api/me/memberships',
    handle(async ({ request }) => {
      const user = requireRole('client')
      const body = v.asObject(await readJson(request))
      const tariffId = v.integer(body, 'tariff_id', 'Тариф', 1, Number.MAX_SAFE_INTEGER)
      return HttpResponse.json(toMembership(createMembership(user.id, tariffId)), { status: 201 })
    }),
  ),

  http.get(
    '/api/me/bookings',
    handle(({ request }) => {
      const user = requireRole('client')
      const url = new URL(request.url)
      const scope = url.searchParams.get('scope')
      if (scope !== 'upcoming' && scope !== 'past') {
        fail(400, 'validation_error', 'Параметр scope: upcoming или past')
      }
      const page = paginate(listUserBookings(user.id, scope), url)
      return HttpResponse.json({
        items: page.items.map((booking) => toBooking(booking, user)),
        total: page.total,
      })
    }),
  ),
]
