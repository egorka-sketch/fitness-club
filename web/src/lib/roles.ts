import type { Role } from '@/api/types'

/** Куда попадает пользователь после входа: у каждой роли свой кабинет */
export const HOME_BY_ROLE: Record<Role, string> = {
  client: '/app',
  admin: '/admin',
}

export const ROLE_LABEL: Record<Role, string> = {
  client: 'Клиент',
  admin: 'Администратор',
}

/**
 * Адрес из параметра ?next= после входа. Принимаем только внутренние пути вида "/app/…":
 * иначе ссылкой /login?next=https://чужой-сайт можно было бы увести человека с нашего сайта.
 */
export function safeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null
  return next
}
