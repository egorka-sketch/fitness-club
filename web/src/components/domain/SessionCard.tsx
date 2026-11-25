import { Check, MapPin } from 'lucide-react'
import { useLocation } from 'react-router'
import { useAuth } from '@/app/auth'
import type { Session } from '@/api/types'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { classColor } from '@/lib/classColors'
import { CLUB } from '@/lib/club'
import { cn } from '@/lib/cn'
import { dateKeyOf, formatDayLabel, formatTime } from '@/lib/dates'
import { sessionView, type SessionView } from '@/lib/session'
import { IntensityMeter } from './IntensityMeter'
import { SpotsMeter } from './SpotsMeter'

interface SessionCardProps {
  session: Session
  /**
   * row — широкая карточка-строка (списки, телефон);
   * compact — узкая карточка для колонки недельной сетки.
   */
  variant?: 'row' | 'compact'
  /** показать над временем дату («пн, 16 ноября») — когда в списке занятия разных дней */
  showDate?: boolean
  /** порядковый номер в списке: карточки появляются по очереди с шагом 30 мс (раздел 4.5) */
  index?: number
  /** обработчики кнопок «Записаться» и «Отменить». Запись появится на этапе 3 */
  onBook?: (session: Session) => void
  onCancel?: (session: Session) => void
  /** адрес страницы занятия: если задан, название становится ссылкой (кабинеты тренера и админа) */
  onCancelSession?: (session: Session) => void
}

/**
 * Карточка занятия (раздел 4.6): цветная полоса вида занятий, время, название, тренер,
 * зал, интенсивность, индикатор мест и действие. Какое действие показать, решает
 * функция sessionView() из lib/session.ts — по таблице раздела 7.1.
 */
export function SessionCard({
  session,
  variant = 'row',
  showDate = false,
  index = 0,
  onBook,
  onCancel,
  onCancelSession,
}: SessionCardProps) {
  const { user } = useAuth()
  const view = sessionView(session, user)
  const isCompact = variant === 'compact'
  // Прошедшие и отменённые занятия приглушаем, индикатор мест им не нужен
  const isOver = view === 'cancelled' || view === 'finished'

  return (
    <article
      // Полоса слева — цвет вида занятий. Он приходит из API ключом, поэтому задаётся через style
      style={{
        borderLeftColor: classColor(session.class_type.color),
        animationDelay: `${index * 30}ms`,
      }}
      className={cn(
        'relative animate-rise-in rounded-card border border-l-4 border-border bg-surface-1',
        isCompact
          ? 'flex flex-col gap-2.5 p-3'
          : 'grid gap-4 p-4 sm:p-5 lg:grid-cols-[auto_1fr_11rem_auto] lg:items-center lg:gap-6',
        view === 'cancelled' && 'opacity-50',
        view === 'finished' && 'opacity-70',
      )}
    >
      {/* Время */}
      <div className={cn(!isCompact && 'lg:w-40')}>
        {showDate && (
          <p className="mb-1 text-sm text-text-muted">
            {formatDayLabel(dateKeyOf(session.starts_at))}
          </p>
        )}
        <p className="flex items-baseline gap-1.5 numeric font-display whitespace-nowrap">
          <span className={cn('font-bold', isCompact ? 'text-lg' : 'text-3xl')}>
            {formatTime(session.starts_at)}
          </span>
          <span className={cn('text-text-muted', isCompact ? 'text-xs' : 'text-sm')}>
            –{formatTime(session.ends_at)}
          </span>
        </p>
      </div>

      {/* Что, кто и где */}
      <div className="min-w-0">
        <h3 className={cn('font-semibold', isCompact ? 'text-[15px] leading-snug' : 'text-lg')}>
          {session.class_type.name}
        </h3>
        <div
          className={cn(
            'mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-muted',
            isCompact && 'flex-col items-start',
          )}
        >
          <span className="inline-flex max-w-full min-w-0 items-center gap-2">
            <Avatar name={session.trainer.name} photoUrl={session.trainer.photo_url} size="xs" />
            <span className="truncate">{session.trainer.name}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden className="size-3.5 text-text-faint" />
            {session.room}
          </span>
          {!isCompact && <IntensityMeter intensity={session.class_type.intensity} />}
        </div>
      </div>

      {/* Места */}
      {isOver ? (
        // пустая ячейка держит сетку: кнопка остаётся в своей колонке
        !isCompact && <div className="max-lg:hidden" />
      ) : (
        <SpotsMeter capacity={session.capacity} booked={session.booked_count} />
      )}

      {/* Действие */}
      <SessionAction
        session={session}
        view={view}
        compact={isCompact}
        onBook={onBook}
        onCancel={onCancel}
        onCancelSession={onCancelSession}
      />
    </article>
  )
}

/** Кнопка или бейдж в зависимости от состояния карточки — таблица раздела 7.1 */
function SessionAction({
  session,
  view,
  compact,
  onBook,
  onCancel,
  onCancelSession,
}: {
  session: Session
  view: SessionView
  compact: boolean
  onBook?: (session: Session) => void
  onCancel?: (session: Session) => void
  onCancelSession?: (session: Session) => void
}) {
  const location = useLocation()
  const size = compact ? 'sm' : 'md'
  // на телефоне и в узкой колонке кнопка тянется на всю ширину, на десктопе — по содержимому
  const wide = compact ? 'w-full' : 'max-lg:w-full lg:min-w-36'

  switch (view) {
    case 'cancelled':
      return <Badge tone="danger">Отменено</Badge>
    case 'finished':
      return <Badge>Завершено</Badge>
    case 'ongoing':
      return <Badge tone="info">Идёт</Badge>
    case 'staff':
      // администратор не записывается, зато может отменить занятие
      return onCancelSession ? (
        <Button
          variant="secondary"
          size="sm"
          className={compact ? 'w-full' : undefined}
          aria-label="Отменить занятие"
          onClick={() => onCancelSession(session)}
        >
          {/* в узкой колонке недельной сетки длинная подпись не помещается */}
          {compact ? 'Отменить' : 'Отменить занятие'}
        </Button>
      ) : null

    case 'guest': {
      // после входа человек вернётся на ту же страницу расписания
      const next = encodeURIComponent(location.pathname + location.search)
      return (
        <ButtonLink to={`/login?next=${next}`} size={size} className={wide}>
          Записаться
        </ButtonLink>
      )
    }

    case 'booked':
    case 'booked_locked':
      return (
        <div className={cn('flex flex-col gap-2', !compact && 'lg:items-end')}>
          <Badge tone="accent" icon={<Check aria-hidden />} className="w-fit">
            Вы записаны
          </Badge>
          {view === 'booked' && onCancel && (
            <Button variant="secondary" size="sm" onClick={() => onCancel(session)}>
              Отменить
            </Button>
          )}
          {view === 'booked_locked' && (
            <p className="max-w-44 text-xs text-text-faint lg:text-right">
              Отмена недоступна менее чем за {CLUB.cancelHours} часа
            </p>
          )}
        </div>
      )

    case 'full':
      return (
        <Button variant="secondary" size={size} disabled className={wide}>
          Мест нет
        </Button>
      )

    case 'bookable':
      // Пока странице не передали обработчик записи, кнопка ведёт в расписание кабинета
      return onBook ? (
        <Button size={size} className={wide} onClick={() => onBook(session)}>
          Записаться
        </Button>
      ) : (
        <ButtonLink to="/app/schedule" size={size} className={wide}>
          Записаться
        </ButtonLink>
      )
  }
}

/** Скелетон той же формы, что и карточка: при загрузке страница не «прыгает» */
export function SessionCardSkeleton({ variant = 'row' }: { variant?: 'row' | 'compact' }) {
  if (variant === 'compact') {
    return (
      <div className="flex flex-col gap-2.5 rounded-card border border-border bg-surface-1 p-3">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-full" />
      </div>
    )
  }
  return (
    <div className="grid gap-4 rounded-card border border-border bg-surface-1 p-4 sm:p-5 lg:grid-cols-[auto_1fr_11rem_auto] lg:items-center lg:gap-6">
      <Skeleton className="h-9 w-32" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-56 max-w-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-11 w-full lg:w-36" />
    </div>
  )
}
