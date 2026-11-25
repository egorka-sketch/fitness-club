import type { Session, User } from '@/api/types'
import { CLUB } from './club'
import { minutesUntil } from './dates'

/*
 * Что показывать на карточке занятия (docs/frontend-plan.md, раздел 7.1).
 * Таблица из плана превращена в одну функцию: карточка сама ничего не решает,
 * она только рисует то состояние, которое функция вернула.
 */

export type SessionView =
  /** занятие отменено: бейдж «Отменено», без кнопки */
  | 'cancelled'
  /** занятие уже закончилось */
  | 'finished'
  /** занятие идёт прямо сейчас */
  | 'ongoing'
  /** клиент записан и ещё может отменить запись */
  | 'booked'
  /** клиент записан, но до начала меньше 2 часов — отменить уже нельзя */
  | 'booked_locked'
  /** гость: «Записаться» ведёт на страницу входа */
  | 'guest'
  /** администратор: вместо записи — отмена занятия */
  | 'staff'
  /** свободных мест нет */
  | 'full'
  /** клиент может записаться */
  | 'bookable'

/** Свободных мест на занятии */
export function spotsLeft(session: Session): number {
  return Math.max(0, session.capacity - session.booked_count)
}

/** Порядок проверок повторяет таблицу раздела 7.1 сверху вниз */
export function sessionView(session: Session, user: User | null, now = new Date()): SessionView {
  if (session.status === 'cancelled') return 'cancelled'
  if (minutesUntil(session.ends_at, now) <= 0) return 'finished'
  if (minutesUntil(session.starts_at, now) <= 0) return 'ongoing'

  // Гостю на занятии без мест показываем «Мест нет», а не «Записаться»: незачем вести
  // человека на страницу входа ради занятия, на которое всё равно не попасть
  if (!user) return spotsLeft(session) === 0 ? 'full' : 'guest'
  if (user.role !== 'client') return 'staff'

  if (session.my_booking?.status === 'booked') {
    const canCancel = minutesUntil(session.starts_at, now) > CLUB.cancelHours * 60
    return canCancel ? 'booked' : 'booked_locked'
  }
  if (spotsLeft(session) === 0) return 'full'
  return 'bookable'
}
