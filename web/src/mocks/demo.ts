/*
 * Мелочи про демо-режим, которые нужны не только мок-серверу, но и самим страницам:
 * кнопкам «Войти как…» и «Сбросить демо-данные».
 *
 * Файл специально крошечный и ни от чего не зависит: остальной код моков (MSW, база,
 * демо-данные) подгружается отдельно и только при VITE_USE_MOCKS=true, а эти несколько
 * строк можно спокойно импортировать откуда угодно.
 */

/** Пароль всех демо-аккаунтов */
export const DEMO_PASSWORD = 'impulse123'

/** Аккаунты для кнопок «Войти как…» на странице входа */
export const DEMO_ACCOUNTS = {
  client: 'client@impulse.ru',
  admin: 'admin@impulse.ru',
} as const

/** Ключ localStorage, под которым лежит «база данных» моков */
export const DB_KEY = 'impulse-mock-db-v1'
/** Ключ localStorage с id вошедшего пользователя (замена cookie с JWT) */
export const USER_KEY = 'impulse-mock-user-id'

/**
 * «Сбросить демо-данные»: стираем сохранённую базу и перезагружаем страницу.
 * При загрузке моки не найдут сохранённых данных и создадут демо-данные заново.
 */
export function resetDemoData(): void {
  localStorage.removeItem(DB_KEY)
  window.location.reload()
}
