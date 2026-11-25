/*
 * Телефон в форме (docs/frontend-plan.md, раздел 5.1): человек видит маску
 * «+7 (917) 123-45-67», а в API уходит «+79171234567».
 * В состоянии формы храним только 10 цифр номера без «+7» — из них получается и то и другое.
 */

/** Достаёт из того, что напечатано в поле, до 10 цифр номера */
export function phoneDigits(input: string): string {
  let digits = input.replace(/\D/g, '')
  // Поле само дописывает «+7», поэтому первая семёрка — не часть номера.
  // То же, если вставили номер целиком: 8 917… или 7 917…
  if (input.trim().startsWith('+7') || (digits.length === 11 && /^[78]/.test(digits))) {
    digits = digits.slice(1)
  }
  return digits.slice(0, 10)
}

/** 10 цифр → «+7 (917) 123-45-67». Неполный номер форматируется, насколько введён */
export function maskPhone(digits: string): string {
  if (digits === '') return ''
  let masked = `+7 (${digits.slice(0, 3)}`
  if (digits.length > 3) masked += `) ${digits.slice(3, 6)}`
  if (digits.length > 6) masked += `-${digits.slice(6, 8)}`
  if (digits.length > 8) masked += `-${digits.slice(8, 10)}`
  return masked
}

/** 10 цифр → «+79171234567» для API */
export function toApiPhone(digits: string): string {
  return `+7${digits}`
}
