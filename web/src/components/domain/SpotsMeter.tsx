import { cn } from '@/lib/cn'
import { countOf, WORDS } from '@/lib/format'

interface SpotsMeterProps {
  capacity: number
  booked: number
  /** без подписи — только полоска (узкие карточки недельной сетки подписывают сами) */
  hideLabel?: boolean
  className?: string
}

/** Подпись к индикатору: «Осталось 3 места» / «Мест нет» */
export function spotsLabel(capacity: number, booked: number): string {
  const left = Math.max(0, capacity - booked)
  if (left === 0) return 'Мест нет'
  return `Осталось ${countOf(left, WORDS.spot)}`
}

/**
 * Фирменный индикатор мест (раздел 4.6): полоска из capacity делений.
 * Занятые деления серые, свободные — лаймовые; если свободно 3 или меньше — оранжевые;
 * мест нет — вся полоска серая. Больше 20 мест — сплошная полоса вместо делений.
 */
export function SpotsMeter({ capacity, booked, hideLabel = false, className }: SpotsMeterProps) {
  const left = Math.max(0, capacity - booked)
  const isLow = left > 0 && left <= 3
  const freeColor = isLow ? 'bg-warning' : 'bg-accent'

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {capacity <= 20 ? (
        <div aria-hidden className="flex gap-0.5">
          {Array.from({ length: capacity }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                i < booked ? 'bg-text-faint/60' : freeColor,
              )}
            />
          ))}
        </div>
      ) : (
        <div aria-hidden className={cn('h-1.5 overflow-hidden rounded-full', freeColor)}>
          <div
            className="h-full bg-text-faint"
            style={{ width: `${(booked / capacity) * 100}%` }}
          />
        </div>
      )}
      {!hideLabel && (
        <p
          className={cn(
            'text-sm font-medium',
            left === 0 ? 'text-text-faint' : isLow ? 'text-warning' : 'text-text-muted',
          )}
        >
          {spotsLabel(capacity, booked)}
        </p>
      )}
    </div>
  )
}
