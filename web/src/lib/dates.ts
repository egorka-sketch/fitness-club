import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns'

/*
 * Работа с датами (docs/frontend-plan.md, раздел 6.4).
 *
 * В проекте два вида значений, как в api.md:
 *  - календарная дата "YYYY-MM-DD" (тип DateKey) — параметры from/to, birth_day, start_date;
 *  - момент времени в RFC 3339 "2026-11-16T19:00:00+04:00" — starts_at, created_at.
 *
 * Клуб живёт по самарскому времени. Чтобы у человека с ноутбуком в другом часовом поясе
 * занятие не «переехало» на другой час или день, всё показываем через Intl с timeZone клуба.
 */

export const CLUB_TZ = 'Europe/Samara'
/** В Самаре нет перехода на летнее время, поэтому смещение постоянное */
export const CLUB_UTC_OFFSET = '+04:00'
const CLUB_OFFSET_MS = 4 * 60 * 60 * 1000

/** Календарная дата в формате "YYYY-MM-DD" */
export type DateKey = string

// ---------- Момент времени → календарная дата клуба ----------

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CLUB_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** На какую дату (по времени клуба) приходится момент времени */
export function dateKeyOf(instant: Date | string): DateKey {
  const parts = partsFormatter.formatToParts(new Date(instant))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Сегодняшняя дата в клубе */
export function todayKey(): DateKey {
  return dateKeyOf(new Date())
}

// ---------- Арифметика календарных дат ----------
// Для сложения дней и поиска понедельника превращаем "YYYY-MM-DD" в Date (полночь в поясе
// браузера), считаем через date-fns и возвращаем обратно в строку. Часовой пояс тут не важен:
// мы и создаём, и читаем дату одним и тем же способом.

export function parseDateKey(key: DateKey): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function toDateKey(date: Date): DateKey {
  return format(date, 'yyyy-MM-dd')
}

export function addDaysKey(key: DateKey, days: number): DateKey {
  return toDateKey(addDays(parseDateKey(key), days))
}

/** Понедельник недели, в которую попадает дата (неделя начинается с понедельника) */
export function weekStartKey(key: DateKey): DateKey {
  return toDateKey(startOfWeek(parseDateKey(key), { weekStartsOn: 1 }))
}

/** Семь дат недели: с понедельника по воскресенье */
export function weekDays(key: DateKey): DateKey[] {
  const monday = weekStartKey(key)
  return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i))
}

/** Сколько дней от from до to (отрицательное число, если to раньше) */
export function diffDays(from: DateKey, to: DateKey): number {
  return differenceInCalendarDays(parseDateKey(to), parseDateKey(from))
}

// ---------- Сборка моментов времени в формате API ----------

/** Дата и время клуба → строка RFC 3339: clubDateTime('2026-11-16', '19:00') */
export function clubDateTime(key: DateKey, time: string): string {
  return `${key}T${time}:00${CLUB_UTC_OFFSET}`
}

/** Date → строка RFC 3339 со смещением клуба, как отдаёт сервер */
export function toClubISO(instant: Date): string {
  // Сдвигаем время на +4 часа и берём «UTC-запись» — получаются самарские цифры на часах
  const shifted = new Date(instant.getTime() + CLUB_OFFSET_MS)
  return shifted.toISOString().slice(0, 19) + CLUB_UTC_OFFSET
}

export function addMinutes(iso: string, minutes: number): string {
  return toClubISO(new Date(new Date(iso).getTime() + minutes * 60_000))
}

/** Сколько минут осталось до момента (отрицательное число, если он уже прошёл) */
export function minutesUntil(iso: string, now: Date = new Date()): number {
  return (new Date(iso).getTime() - now.getTime()) / 60_000
}

// ---------- Показ пользователю ----------

/** Полдень указанной даты по времени клуба — «якорь», чтобы отформатировать календарную дату */
function noonOf(key: DateKey): Date {
  return new Date(clubDateTime(key, '12:00'))
}

function formatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: CLUB_TZ, ...options })
}

const timeFmt = formatter({ hour: '2-digit', minute: '2-digit' })
const dayLabelFmt = formatter({ weekday: 'short', day: 'numeric', month: 'long' })
const dateFmt = formatter({ day: 'numeric', month: 'long' })
const dateYearFmt = formatter({ day: 'numeric', month: 'long', year: 'numeric' })
const weekdayFmt = formatter({ weekday: 'short' })

/** «19:00» */
export function formatTime(instant: string | Date): string {
  return timeFmt.format(new Date(instant))
}

/** «пн, 16 ноября» */
export function formatDayLabel(key: DateKey): string {
  return dayLabelFmt.format(noonOf(key))
}

/** «9 декабря» */
export function formatDate(key: DateKey): string {
  return dateFmt.format(noonOf(key))
}

/** «9 декабря 2026 г.» */
export function formatDateWithYear(key: DateKey): string {
  return dateYearFmt.format(noonOf(key))
}

/** «пн» */
export function formatWeekday(key: DateKey): string {
  return weekdayFmt.format(noonOf(key))
}

/** Число месяца: «16» */
export function dayOfMonth(key: DateKey): number {
  return Number(key.slice(8, 10))
}
