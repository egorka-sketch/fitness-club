import type { Session } from '@/api/types'
import { cn } from '@/lib/cn'
import { dateKeyOf, dayOfMonth, formatWeekday, type DateKey } from '@/lib/dates'
import { SessionCard, SessionCardSkeleton } from './SessionCard'

interface WeekScheduleProps {
  days: DateKey[]
  today: DateKey
  /** занятия недели; undefined — ещё загружаются, рисуем скелетоны */
  sessions: Session[] | undefined
  onBook?: (session: Session) => void
  onCancel?: (session: Session) => void
  /** куда ведёт клик по занятию; не задано — карточки не кликабельны */
  onCancelSession?: (session: Session) => void
}

/** Недельная сетка для десктопа (раздел 4.6): 7 колонок по дням, сегодняшняя подсвечена */
export function WeekSchedule({
  days,
  today,
  sessions,
  onBook,
  onCancel,
  onCancelSession,
}: WeekScheduleProps) {
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((day, dayIndex) => {
        const isToday = day === today
        // занятия приходят отсортированными по времени, остаётся отобрать нужный день
        const daySessions = sessions?.filter((s) => dateKeyOf(s.starts_at) === day)

        return (
          <section
            key={day}
            aria-label={formatWeekday(day) + ' ' + dayOfMonth(day)}
            className={cn(
              'flex min-w-0 flex-col gap-2 rounded-card p-1.5',
              isToday && 'bg-accent-soft',
            )}
          >
            <header className="flex items-baseline gap-2 px-1.5 py-2">
              <span
                className={cn(
                  'numeric font-display text-xl font-bold',
                  isToday ? 'text-accent' : 'text-text',
                )}
              >
                {dayOfMonth(day)}
              </span>
              <span className="text-sm text-text-muted">
                {formatWeekday(day)}
                {isToday && ', сегодня'}
              </span>
            </header>

            {daySessions === undefined ? (
              // число скелетонов разное, чтобы колонки не выглядели одинаковой решёткой
              Array.from({ length: 3 + (dayIndex % 2) }, (_, i) => (
                <SessionCardSkeleton key={i} variant="compact" />
              ))
            ) : daySessions.length === 0 ? (
              <p className="px-1.5 py-6 text-center text-sm text-text-faint">Нет занятий</p>
            ) : (
              daySessions.map((session, i) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  variant="compact"
                  index={dayIndex + i}
                  onBook={onBook}
                  onCancel={onCancel}
                  onCancelSession={onCancelSession}
                />
              ))
            )}
          </section>
        )
      })}
    </div>
  )
}
