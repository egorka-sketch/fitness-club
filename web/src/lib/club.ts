/*
 * Сведения о клубе, которых нет в API: это тексты сайта, а не данные.
 * Собраны в одном месте, чтобы не повторять их по страницам.
 */
export const CLUB = {
  name: 'Импульс',
  city: 'г. Самара',
  hours: 'Ежедневно с 6:30 до 22:30',
  /** Залы клуба: список для формы занятия в админке */
  rooms: ['Зал 1', 'Зал 2', 'Студия'],
  /** Правила из api.md, раздел 3 — показываем их до записи */
  cancelHours: 2,
  attendanceOpensMin: 15,
} as const

/** true, когда фронт работает на моках MSW (см. .env.development) */
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'
