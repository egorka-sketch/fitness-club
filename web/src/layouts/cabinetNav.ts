import { CalendarCheck, CalendarDays, House, Ticket, type LucideIcon } from 'lucide-react'
import type { Role } from '@/api/types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /**
   * true — пункт подсвечивается только при точном совпадении адреса.
   * Нужно главным страницам кабинетов: иначе «/app» считался бы активным и на «/app/schedule».
   */
  end?: boolean
}

/** Пункты меню кабинета для каждой роли */
export const CABINET_NAV: Record<Role, NavItem[]> = {
  client: [
    { to: '/app', label: 'Главная', icon: House, end: true },
    { to: '/app/schedule', label: 'Расписание', icon: CalendarDays },
    { to: '/app/bookings', label: 'Мои записи', icon: CalendarCheck },
    { to: '/app/membership', label: 'Абонемент', icon: Ticket },
  ],
  admin: [{ to: '/admin', label: 'Расписание', icon: CalendarDays, end: true }],
}
