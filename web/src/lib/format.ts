/*
 * Форматирование чисел и слов для интерфейса.
 */

const numberFmt = new Intl.NumberFormat('ru-RU')
const pluralRules = new Intl.PluralRules('ru')

/** Неразрывный пробел: число и слово после него не разъедутся по разным строкам */
const NBSP = '\u00A0'

/** 3500 → «3 500 ₽» */
export function formatRub(amount: number): string {
  return `${numberFmt.format(amount)}${NBSP}₽`
}

/** 1012 → «1 012» */
export function formatNumber(value: number): string {
  return numberFmt.format(value)
}

/** Формы слова для русского языка: 1 место, 3 места, 5 мест */
export interface WordForms {
  one: string
  few: string
  many: string
}

/**
 * Выбирает форму слова под число. Правила склонения знает браузер (Intl.PluralRules):
 * для 1, 21, 31 он отвечает 'one', для 2–4, 22–24 — 'few', для остальных — 'many'.
 */
export function plural(count: number, forms: WordForms): string {
  const rule = pluralRules.select(count)
  if (rule === 'one') return forms.one
  if (rule === 'few') return forms.few
  return forms.many
}

/** Число вместе со словом: «3 места» */
export function countOf(count: number, forms: WordForms): string {
  return `${formatNumber(count)}${NBSP}${plural(count, forms)}`
}

// Готовые наборы форм, чтобы не повторять их по страницам
export const WORDS = {
  spot: { one: 'место', few: 'места', many: 'мест' },
  visit: { one: 'посещение', few: 'посещения', many: 'посещений' },
  day: { one: 'день', few: 'дня', many: 'дней' },
  year: { one: 'год', few: 'года', many: 'лет' },
  minute: { one: 'минута', few: 'минуты', many: 'минут' },
  session: { one: 'занятие', few: 'занятия', many: 'занятий' },
  classType: { one: 'направление', few: 'направления', many: 'направлений' },
  trainer: { one: 'тренер', few: 'тренера', many: 'тренеров' },
  client: { one: 'клиент', few: 'клиента', many: 'клиентов' },
  booking: { one: 'запись', few: 'записи', many: 'записей' },
} satisfies Record<string, WordForms>

/**
 * Имя для приветствия. В API одно поле name с ФИО в порядке «Фамилия Имя Отчество»,
 * поэтому имя — второе слово. Если слово одно, берём его.
 */
export function firstName(fullName: string): string {
  const words = fullName.trim().split(/\s+/)
  return words[1] ?? words[0] ?? ''
}

/** Инициалы для аватара: «Петров Пётр» → «ПП» */
export function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}
