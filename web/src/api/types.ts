/*
 * Типы данных — ровно по docs/api.md, раздел 2.
 * Имена полей в snake_case, как в JSON: слоя переименования нет, что пришло с сервера,
 * то и используется в компонентах.
 */

// ---------- Общее ----------

/** Любой список в API: { items, total }, где total — сколько всего записей без учёта limit/offset */
export interface Page<T> {
  items: T[]
  total: number
}

/** Коды ошибок из api.md, раздел 1 */
export type ApiErrorCode =
  | 'validation_error'
  | 'unauthorized'
  | 'invalid_credentials'
  | 'forbidden'
  | 'not_found'
  | 'email_taken'
  | 'no_active_membership'
  | 'no_visits_left'
  | 'no_seats'
  | 'already_booked'
  | 'session_unavailable'
  | 'cancel_too_late'
  | 'has_active_membership'
  | 'trainer_busy'
  | 'room_busy'
  | 'internal'

/** Плюс 'network' — его ставит сам фронт, когда запрос вообще не дошёл до сервера */
export type ErrorCode = ApiErrorCode | 'network'

/** Тело ответа с ошибкой */
export interface ApiErrorBody {
  error: string
  code: ApiErrorCode
}

// ---------- Модели ----------

/** Тренеры — справочник, а не пользователи: войти в систему могут только клиент и администратор */
export type Role = 'client' | 'admin'

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  /** "YYYY-MM-DD" */
  birth_day: string
  role: Role
  /** RFC 3339 */
  created_at: string
}

/** Публичная карточка тренера. id совпадает с id пользователя-тренера */
export interface Trainer {
  id: number
  name: string
  specialization: string
  bio: string
  experience_years: number
  photo_url: string | null
}

export interface Tariff {
  id: number
  name: string
  description: string
  duration_days: number
  /** null — безлимит */
  visits_limit: number | null
  /** целое число рублей */
  price: number
  is_active: boolean
}

export type MembershipStatus = 'upcoming' | 'active' | 'used_up' | 'expired'

export interface Membership {
  id: number
  user: Pick<User, 'id' | 'name'>
  tariff: Pick<Tariff, 'id' | 'name' | 'visits_limit' | 'duration_days'>
  start_date: string
  end_date: string
  /** null — безлимит */
  visits_left: number | null
  /** статус вычисляет сервер */
  status: MembershipStatus
  /** цена на момент покупки */
  price: number
  created_at: string
}

export type Intensity = 'low' | 'medium' | 'high'
export type ClassColor = 'lime' | 'cyan' | 'violet' | 'orange' | 'pink' | 'amber'

export interface ClassType {
  id: number
  name: string
  description: string
  duration_min: number
  intensity: Intensity
  /** ключ палитры, сами цвета задаёт дизайн-система */
  color: ClassColor
}

export type SessionStatus = 'scheduled' | 'cancelled'
export type BookingStatus = 'booked' | 'cancelled'

export interface Session {
  id: number
  class_type: Pick<ClassType, 'id' | 'name' | 'color' | 'intensity'>
  trainer: Pick<Trainer, 'id' | 'name' | 'photo_url'>
  starts_at: string
  /** сервер считает сам: starts_at + class_type.duration_min */
  ends_at: string
  room: string
  capacity: number
  /** записи со статусами booked и attended */
  booked_count: number
  status: SessionStatus
  /** запись текущего клиента на это занятие; для гостей и не-клиентов всегда null */
  my_booking: { id: number; status: BookingStatus } | null
}

export interface Booking {
  id: number
  session: Session
  user: Pick<User, 'id' | 'name' | 'phone'>
  status: BookingStatus
  created_at: string
  cancelled_at: string | null
}

// ---------- Тела запросов (api.md, раздел 5) ----------

export interface RegisterBody {
  name: string
  email: string
  phone?: string
  birth_day: string
  password: string
}

export interface LoginBody {
  email: string
  password: string
}

export interface SessionBody {
  class_type_id: number
  trainer_id: number
  starts_at: string
  room: string
  capacity: number
}

// ---------- Параметры списков ----------

export interface SessionsParams {
  /** "YYYY-MM-DD", обязательны; диапазон не больше 31 дня */
  from: string
  to: string
  class_type_id?: number
  trainer_id?: number
  include_cancelled?: boolean
}

export interface PageParams {
  limit?: number
  offset?: number
}

export interface MyBookingsParams extends PageParams {
  scope: 'upcoming' | 'past'
}
