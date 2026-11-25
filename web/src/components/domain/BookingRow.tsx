import { MapPin } from 'lucide-react'
import type { Booking, BookingStatus } from '@/api/types'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { classColor } from '@/lib/classColors'
import { CLUB } from '@/lib/club'
import { cn } from '@/lib/cn'
import { dateKeyOf, formatDayLabel, formatTime, minutesUntil } from '@/lib/dates'
import type { Session } from '@/api/types'

/** Подпись и цвет бейджа для статуса записи */
export const BOOKING_STATUS: Record<BookingStatus, { label: string; tone: BadgeTone }> = {
  booked: { label: 'Вы записаны', tone: 'accent' },
  cancelled: { label: 'Отменено', tone: 'neutral' },
}

interface BookingRowProps {
  booking: Booking
  /** открыть подтверждение отмены (функция cancel из useBookingActions) */
  onCancel?: (session: Session) => void
  index?: number
}

/** Строка записи клиента: когда, что, где, статус и «Отменить», пока отмена возможна */
export function BookingRow({ booking, onCancel, index = 0 }: BookingRowProps) {
  const { session, status } = booking
  const sessionCancelled = session.status === 'cancelled'
  const past = status === 'booked' && minutesUntil(session.ends_at) <= 0
  // Отменить можно только запись booked и только если до начала больше 2 часов (правило 2)
  const canCancel = status === 'booked' && minutesUntil(session.starts_at) > CLUB.cancelHours * 60
  const tooLate = status === 'booked' && !canCancel && minutesUntil(session.starts_at) > 0

  return (
    <article
      style={{
        borderLeftColor: classColor(session.class_type.color),
        animationDelay: `${index * 30}ms`,
      }}
      className={cn(
        'flex animate-rise-in flex-col gap-3 rounded-card border border-l-4 border-border bg-surface-1 p-4 sm:flex-row sm:items-center sm:gap-5',
        status === 'cancelled' && 'opacity-60',
      )}
    >
      <div className="sm:w-40">
        <p className="text-sm text-text-muted">{formatDayLabel(dateKeyOf(session.starts_at))}</p>
        <p className="numeric font-display text-2xl font-bold">{formatTime(session.starts_at)}</p>
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{session.class_type.name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
          <span>{session.trainer.name}</span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden className="size-3.5 text-text-faint" />
            {session.room}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        {sessionCancelled ? (
          <Badge tone="danger">Занятие отменено</Badge>
        ) : (
          // прошедшее занятие с неотменённой записью — человек на нём был
          <Badge tone={past ? 'success' : BOOKING_STATUS[status].tone}>
            {past ? 'Посещено' : BOOKING_STATUS[status].label}
          </Badge>
        )}
        {canCancel && onCancel && (
          // my_booking нужен окну отмены: по нему оно узнаёт id записи
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onCancel({ ...session, my_booking: { id: booking.id, status } })}
          >
            Отменить
          </Button>
        )}
        {tooLate && (
          <p className="text-xs text-text-faint">
            Отмена недоступна менее чем за {CLUB.cancelHours} часа
          </p>
        )}
      </div>
    </article>
  )
}

export function BookingRowSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 sm:flex-row sm:items-center sm:gap-5">
      <Skeleton className="h-12 w-32" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-5 w-48 max-w-full" />
        <Skeleton className="h-4 w-36" />
      </div>
      <Skeleton className="h-6 w-28" />
    </div>
  )
}
