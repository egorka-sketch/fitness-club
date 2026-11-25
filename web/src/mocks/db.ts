import type {
  Booking,
  BookingStatus,
  ClassType,
  Membership,
  MembershipStatus,
  RegisterBody,
  Role,
  Session,
  SessionBody,
  SessionStatus,
  Tariff,
  Trainer,
  User,
} from '@/api/types'
import {
  addDaysKey,
  addMinutes,
  dateKeyOf,
  minutesUntil,
  toClubISO,
  todayKey,
  weekStartKey,
} from '@/lib/dates'
import { DB_KEY, USER_KEY } from './demo'
import { fail } from './errors'
import { createSeed } from './seed'

/*
 * «База данных» мок-сервера (docs/frontend-plan.md, раздел 9).
 *
 * Данные лежат в памяти в объекте db и после каждого изменения сохраняются в localStorage,
 * поэтому переживают перезагрузку страницы. Здесь же — бизнес-правила из api.md, раздел 3:
 * обработчики запросов (папка handlers) только разбирают HTTP и вызывают функции отсюда.
 *
 * Строки таблиц (DbUser, DbSession…) хранятся «плоско», с id вместо вложенных объектов —
 * как в настоящей базе. Функции to*() собирают из них ответы в формате API.
 */

// ---------- Таблицы ----------

/** Пользователь с паролем. Пароль хранится открытым текстом — это допустимо только в моках */
/**
 * В моках тренеры лежат в той же таблице с ролью trainer — так проще демо-данным.
 * Войти под тренером нельзя: наружу (GET /trainers) он отдаётся как запись справочника.
 */
export interface DbUser extends Omit<User, 'role'> {
  role: Role | 'trainer'
  password: string
}

/** Профиль тренера: появляется у пользователя с ролью trainer (правило 8) */
export interface DbTrainerProfile {
  user_id: number
  specialization: string
  bio: string
  experience_years: number
  photo_url: string | null
}

export interface DbMembership {
  id: number
  user_id: number
  tariff_id: number
  start_date: string
  end_date: string
  visits_left: number | null
  price: number
  created_at: string
}

export interface DbSession {
  id: number
  class_type_id: number
  trainer_id: number
  starts_at: string
  room: string
  capacity: number
  status: SessionStatus
}

export interface DbBooking {
  id: number
  session_id: number
  user_id: number
  /** с какого абонемента списано посещение — туда же оно вернётся при отмене */
  membership_id: number | null
  status: BookingStatus
  created_at: string
  cancelled_at: string | null
}

export interface Database {
  /** понедельник недели, относительно которой сгенерировано расписание */
  seeded_week: string
  users: DbUser[]
  trainer_profiles: DbTrainerProfile[]
  class_types: ClassType[]
  tariffs: Tariff[]
  memberships: DbMembership[]
  sessions: DbSession[]
  bookings: DbBooking[]
}

// ---------- Хранение ----------

function loadDb(): Database {
  const currentWeek = weekStartKey(todayKey())
  try {
    const saved = localStorage.getItem(DB_KEY)
    if (saved) {
      const parsed = JSON.parse(saved) as Database
      // Расписание в демо-данных привязано к текущей неделе. Если сохранённые данные
      // от прошлой недели, все занятия в них уже прошли — генерируем данные заново.
      if (parsed.seeded_week === currentWeek) return parsed
    }
  } catch {
    // localStorage недоступен или в нём мусор — просто начинаем с чистых демо-данных
  }
  return createSeed()
}

export const db: Database = loadDb()
saveDb()

/** Сохранить текущее состояние. Вызывается после каждого изменения данных */
export function saveDb(): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    // Если место в localStorage закончилось, моки продолжают работать в памяти
  }
}

/** Следующий id для новой строки таблицы */
function nextId(rows: Array<{ id: number }>): number {
  return rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
}

// ---------- «Вход» ----------
// Настоящий сервер кладёт JWT в httpOnly-cookie. Мок такую cookie поставить не может,
// поэтому просто помнит id вошедшего пользователя в localStorage.

export function getCurrentUser(): DbUser | null {
  const id = Number(localStorage.getItem(USER_KEY))
  return db.users.find((user) => user.id === id) ?? null
}

export function setCurrentUser(user: DbUser | null): void {
  if (user) localStorage.setItem(USER_KEY, String(user.id))
  else localStorage.removeItem(USER_KEY)
}

/** Запрос только для вошедших: иначе 401 */
export function requireUser(): DbUser {
  return getCurrentUser() ?? fail(401, 'unauthorized', 'Войдите в аккаунт')
}

/** Запрос только для указанных ролей: иначе 403 */
export function requireRole(...roles: Array<DbUser['role']>): DbUser {
  const user = requireUser()
  if (!roles.includes(user.role)) fail(403, 'forbidden', 'Недостаточно прав')
  return user
}

// ---------- Поиск строк ----------

export function findUser(id: number): DbUser {
  return db.users.find((u) => u.id === id) ?? fail(404, 'not_found', 'Пользователь не найден')
}

export function findClassType(id: number): ClassType {
  return db.class_types.find((c) => c.id === id) ?? fail(404, 'not_found', 'Вид занятий не найден')
}

export function findTariff(id: number): Tariff {
  return db.tariffs.find((t) => t.id === id) ?? fail(404, 'not_found', 'Тариф не найден')
}

export function findSession(id: number): DbSession {
  return db.sessions.find((s) => s.id === id) ?? fail(404, 'not_found', 'Занятие не найдено')
}

// ---------- Сборка ответов в формате API ----------

export function toUser(user: DbUser): User {
  // Поля перечислены явно: пароль (и любое поле, которое появится в таблице позже)
  // не попадёт в ответ случайно
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    birth_day: user.birth_day,
    role: user.role === 'admin' ? 'admin' : 'client',
    created_at: user.created_at,
  }
}

export function toTrainer(user: DbUser): Trainer {
  const profile = db.trainer_profiles.find((p) => p.user_id === user.id)
  return {
    id: user.id,
    name: user.name,
    specialization: profile?.specialization ?? '',
    bio: profile?.bio ?? '',
    experience_years: profile?.experience_years ?? 0,
    photo_url: profile?.photo_url ?? null,
  }
}

/** Статус абонемента вычисляется, а не хранится (api.md, модель Membership) */
export function membershipStatus(m: DbMembership, today = todayKey()): MembershipStatus {
  if (today < m.start_date) return 'upcoming'
  if (today > m.end_date) return 'expired'
  if (m.visits_left === 0) return 'used_up'
  return 'active'
}

export function toMembership(m: DbMembership): Membership {
  const user = findUser(m.user_id)
  const tariff = findTariff(m.tariff_id)
  return {
    id: m.id,
    user: { id: user.id, name: user.name },
    tariff: {
      id: tariff.id,
      name: tariff.name,
      visits_limit: tariff.visits_limit,
      duration_days: tariff.duration_days,
    },
    start_date: m.start_date,
    end_date: m.end_date,
    visits_left: m.visits_left,
    status: membershipStatus(m),
    price: m.price,
    created_at: m.created_at,
  }
}

/** Запись «занимает место», пока она не отменена */
function holdsSeat(status: BookingStatus): boolean {
  return status === 'booked'
}

/** booked_count: неотменённые записи */
export function bookedCount(sessionId: number): number {
  return db.bookings.filter((b) => b.session_id === sessionId && holdsSeat(b.status)).length
}

export function sessionEndsAt(session: DbSession): string {
  return addMinutes(session.starts_at, findClassType(session.class_type_id).duration_min)
}

/** viewer — кто смотрит: от него зависит поле my_booking */
export function toSession(session: DbSession, viewer: DbUser | null): Session {
  const classType = findClassType(session.class_type_id)
  const trainer = toTrainer(findUser(session.trainer_id))

  // my_booking заполняется только для клиента и только неотменённой записью
  const mine =
    viewer?.role === 'client'
      ? db.bookings.find(
          (b) => b.session_id === session.id && b.user_id === viewer.id && b.status !== 'cancelled',
        )
      : undefined

  return {
    id: session.id,
    class_type: {
      id: classType.id,
      name: classType.name,
      color: classType.color,
      intensity: classType.intensity,
    },
    trainer: { id: trainer.id, name: trainer.name, photo_url: trainer.photo_url },
    starts_at: session.starts_at,
    ends_at: sessionEndsAt(session),
    room: session.room,
    capacity: session.capacity,
    booked_count: bookedCount(session.id),
    status: session.status,
    my_booking: mine ? { id: mine.id, status: mine.status } : null,
  }
}

export function toBooking(booking: DbBooking, viewer: DbUser | null): Booking {
  const user = findUser(booking.user_id)
  return {
    id: booking.id,
    session: toSession(findSession(booking.session_id), viewer),
    user: { id: user.id, name: user.name, phone: user.phone },
    status: booking.status,
    created_at: booking.created_at,
    cancelled_at: booking.cancelled_at,
  }
}

// ---------- Авторизация (api.md, 5.1 и правило 7) ----------

type NewUser = Required<Pick<RegisterBody, 'name' | 'email' | 'birth_day' | 'password'>> & {
  phone: string | null
  role: Role
}

/** Email уникален без учёта регистра */
function assertEmailFree(email: string, exceptUserId?: number): void {
  const taken = db.users.some(
    (u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== exceptUserId,
  )
  if (taken) fail(409, 'email_taken', 'Этот email уже зарегистрирован')
}

export function createUser(data: NewUser): DbUser {
  assertEmailFree(data.email)
  if (data.birth_day > todayKey()) {
    fail(400, 'validation_error', 'Дата рождения не может быть в будущем')
  }
  const user: DbUser = {
    id: nextId(db.users),
    name: data.name,
    email: data.email.toLowerCase(),
    phone: data.phone,
    birth_day: data.birth_day,
    role: data.role,
    created_at: toClubISO(new Date()),
    password: data.password,
  }
  db.users.push(user)
  saveDb()
  return user
}

export function checkCredentials(email: string, password: string): DbUser {
  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
  // Одинаковый ответ и для «нет такого email», и для «неверный пароль»:
  // так нельзя перебором выяснить, какие адреса зарегистрированы
  if (!user || user.password !== password || user.role === 'trainer') {
    fail(401, 'invalid_credentials', 'Неверный email или пароль')
  }
  return user
}

// ---------- Тренеры (5.4) ----------

export function listTrainerUsers(): DbUser[] {
  return db.users
    .filter((u) => u.role === 'trainer')
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

// ---------- Виды занятий (5.5) ----------

// ---------- Тарифы (5.6) ----------

/** По возрастанию цены; архивные — только если попросил администратор */
export function listTariffs(includeInactive: boolean): Tariff[] {
  return db.tariffs.filter((t) => includeInactive || t.is_active).sort((a, b) => a.price - b.price)
}

// ---------- Расписание (5.8, правила 3 и 5) ----------

export interface SessionFilter {
  from: string
  to: string
  classTypeId?: number
  trainerId?: number
  includeCancelled: boolean
}

export function listSessions(filter: SessionFilter): DbSession[] {
  return db.sessions
    .filter((s) => {
      const date = dateKeyOf(s.starts_at)
      if (date < filter.from || date > filter.to) return false
      if (!filter.includeCancelled && s.status === 'cancelled') return false
      if (filter.classTypeId !== undefined && s.class_type_id !== filter.classTypeId) return false
      if (filter.trainerId !== undefined && s.trainer_id !== filter.trainerId) return false
      return true
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.id - b.id)
}

/** Два отрезка времени пересекаются, если каждый начинается раньше, чем кончается другой */
function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}

/**
 * Правило 5: у тренера не может быть двух занятий одновременно, в одном зале — тоже.
 * exceptId — id занятия, которое редактируем (с самим собой оно не конфликтует).
 */
function assertNoConflicts(body: SessionBody, exceptId?: number): void {
  const start = new Date(body.starts_at).getTime()
  const end = start + findClassType(body.class_type_id).duration_min * 60_000

  for (const other of db.sessions) {
    if (other.id === exceptId || other.status === 'cancelled') continue
    const otherStart = new Date(other.starts_at).getTime()
    const otherEnd = new Date(sessionEndsAt(other)).getTime()
    if (!overlaps(start, end, otherStart, otherEnd)) continue

    if (other.trainer_id === body.trainer_id) {
      fail(409, 'trainer_busy', 'У тренера в это время уже есть занятие')
    }
    if (other.room === body.room) fail(409, 'room_busy', 'Зал в это время занят')
  }
}

/** В теле занятия пришли id вида занятий и тренера — проверяем, что они существуют */
function assertSessionRefs(body: SessionBody): void {
  if (!db.class_types.some((c) => c.id === body.class_type_id)) {
    fail(400, 'validation_error', 'Вид занятий не найден')
  }
  if (!db.users.some((u) => u.id === body.trainer_id && u.role === 'trainer')) {
    fail(400, 'validation_error', 'Тренер не найден')
  }
}

export function createSession(body: SessionBody): DbSession {
  assertSessionRefs(body)
  assertNoConflicts(body)
  const session: DbSession = { id: nextId(db.sessions), ...body, status: 'scheduled' }
  db.sessions.push(session)
  saveDb()
  return session
}

/** Вернуть посещение в абонемент, с которого оно было списано (у безлимита возвращать нечего) */
function refundVisit(booking: DbBooking): void {
  const membership = db.memberships.find((m) => m.id === booking.membership_id)
  if (membership && membership.visits_left !== null) membership.visits_left += 1
}

/** Правило 3: при отмене занятия все активные записи отменяются, посещения возвращаются */
export function cancelSession(id: number): DbSession {
  const session = findSession(id)
  if (session.status === 'cancelled') return session

  session.status = 'cancelled'
  const now = toClubISO(new Date())
  for (const booking of db.bookings) {
    if (booking.session_id !== id || booking.status !== 'booked') continue
    booking.status = 'cancelled'
    booking.cancelled_at = now
    refundVisit(booking)
  }
  saveDb()
  return session
}

// ---------- Мой профиль (5.2) ----------

// ---------- Абонементы (5.2, 5.7 и правило 6) ----------

/** «Живой» абонемент — действующий или ещё не начавшийся. Пока он есть, новый купить нельзя */
function isLive(m: DbMembership): boolean {
  const status = membershipStatus(m)
  return status === 'active' || status === 'upcoming'
}

/** Сначала active/upcoming, потом остальные по убыванию start_date */
export function listUserMemberships(userId: number): DbMembership[] {
  return db.memberships
    .filter((m) => m.user_id === userId)
    .sort(
      (a, b) => Number(isLive(b)) - Number(isLive(a)) || b.start_date.localeCompare(a.start_date),
    )
}

/** Правило 6. Клиент покупает с сегодняшнего дня, админ может выдать с любой даты */
export function createMembership(
  userId: number,
  tariffId: number,
  startDate = todayKey(),
): DbMembership {
  const tariff = db.tariffs.find((t) => t.id === tariffId && t.is_active)
  if (!tariff) fail(404, 'not_found', 'Тариф не найден или в архиве')
  if (db.memberships.some((m) => m.user_id === userId && isLive(m))) {
    fail(409, 'has_active_membership', 'У клиента уже есть действующий абонемент')
  }
  const membership: DbMembership = {
    id: nextId(db.memberships),
    user_id: userId,
    tariff_id: tariff.id,
    start_date: startDate,
    end_date: addDaysKey(startDate, tariff.duration_days - 1),
    visits_left: tariff.visits_limit,
    price: tariff.price, // цена запоминается: тариф потом может подорожать
    created_at: toClubISO(new Date()),
  }
  db.memberships.push(membership)
  saveDb()
  return membership
}

// ---------- Записи (5.9 и правила 1–2) ----------

/** Сколько минут до начала занятия нужно, чтобы запись ещё можно было отменить */
const CANCEL_LIMIT_MIN = 120

/** Правило 1: проверки идут в том же порядке, что в api.md */
export function createBooking(user: DbUser, sessionId: number): DbBooking {
  const session = findSession(sessionId)
  if (session.status !== 'scheduled' || minutesUntil(session.starts_at) <= 0) {
    fail(409, 'session_unavailable', 'Занятие отменено или уже началось')
  }
  const already = db.bookings.some(
    (b) => b.session_id === session.id && b.user_id === user.id && holdsSeat(b.status),
  )
  if (already) fail(409, 'already_booked', 'Вы уже записаны на это занятие')
  if (bookedCount(session.id) >= session.capacity) {
    fail(409, 'no_seats', 'Свободных мест нет')
  }

  // абонемент должен действовать на дату занятия, а не на сегодня
  const date = dateKeyOf(session.starts_at)
  const covering = db.memberships.filter(
    (m) => m.user_id === user.id && m.start_date <= date && date <= m.end_date,
  )
  if (covering.length === 0) {
    fail(409, 'no_active_membership', 'Нет абонемента, действующего на дату занятия')
  }
  const membership = covering.find((m) => m.visits_left === null || m.visits_left > 0)
  if (!membership) fail(409, 'no_visits_left', 'В абонементе закончились посещения')

  // посещение списывается сразу при записи
  if (membership.visits_left !== null) membership.visits_left -= 1
  const booking: DbBooking = {
    id: nextId(db.bookings),
    session_id: session.id,
    user_id: user.id,
    membership_id: membership.id,
    status: 'booked',
    created_at: toClubISO(new Date()),
    cancelled_at: null,
  }
  db.bookings.push(booking)
  saveDb()
  return booking
}

/** Правило 2: отмена не позже чем за 2 часа до начала, посещение возвращается */
export function cancelBooking(user: DbUser, bookingId: number): DbBooking {
  const booking = db.bookings.find((b) => b.id === bookingId)
  // чужую запись не показываем вовсе: для клиента её как будто нет
  if (!booking || booking.user_id !== user.id) fail(404, 'not_found', 'Запись не найдена')
  if (booking.status === 'cancelled') return booking

  const session = findSession(booking.session_id)
  if (booking.status !== 'booked' || minutesUntil(session.starts_at) < CANCEL_LIMIT_MIN) {
    fail(409, 'cancel_too_late', 'Отменить запись можно не позже чем за 2 часа до начала')
  }
  booking.status = 'cancelled'
  booking.cancelled_at = toClubISO(new Date())
  refundVisit(booking)
  saveDb()
  return booking
}

/**
 * Записи клиента. upcoming — занятие ещё не закончилось, по возрастанию времени;
 * past — прошедшие, по убыванию. Отменённые записи остаются в списке со своим статусом.
 */
export function listUserBookings(userId: number, scope: 'upcoming' | 'past'): DbBooking[] {
  const now = Date.now()
  const startOf = (b: DbBooking) => new Date(findSession(b.session_id).starts_at).getTime()
  const endOf = (b: DbBooking) => new Date(sessionEndsAt(findSession(b.session_id))).getTime()

  const mine = db.bookings.filter((b) => b.user_id === userId)
  return scope === 'upcoming'
    ? mine.filter((b) => endOf(b) > now).sort((a, b) => startOf(a) - startOf(b))
    : mine.filter((b) => endOf(b) <= now).sort((a, b) => startOf(b) - startOf(a))
}
