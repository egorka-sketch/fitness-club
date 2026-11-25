import { api } from './client'
import type { Booking } from './types'

// api.md, раздел 5

/** Запись на занятие. Ошибки: session_unavailable, already_booked, no_seats, no_active_membership, no_visits_left */
export const bookSession = (sessionId: number) =>
  api.post<Booking>(`/sessions/${sessionId}/bookings`)

/** Отмена своей записи. Ошибка: cancel_too_late */
export const cancelBooking = (bookingId: number) =>
  api.post<Booking>(`/bookings/${bookingId}/cancel`)
