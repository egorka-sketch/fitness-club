import { api } from './client'
import type { Booking, Membership, MyBookingsParams, Page } from './types'

// api.md, раздел 5 — «мой профиль»: данные вошедшего пользователя

/** Сначала действующий или будущий абонемент, потом остальные по убыванию даты начала */
export const listMyMemberships = () => api.get<Page<Membership>>('/me/memberships')

/** Покупка. Ошибки: has_active_membership, not_found (тариф в архиве) */
export const buyMembership = (tariffId: number) =>
  api.post<Membership>('/me/memberships', { tariff_id: tariffId })

/** scope=upcoming — занятия, которые ещё не закончились; past — прошедшие */
export const listMyBookings = (params: MyBookingsParams) =>
  api.get<Page<Booking>>('/me/bookings', params)
