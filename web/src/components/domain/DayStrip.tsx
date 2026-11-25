import { cn } from '@/lib/cn'
import { dayOfMonth, formatDayLabel, formatWeekday, type DateKey } from '@/lib/dates'

interface DayStripProps {
  /** 7 дат недели, с понедельника */
  days: DateKey[]
  selected: DateKey
  today: DateKey
  /** дни, на которые у клиента есть записи: под числом рисуется точка */
  markedDays?: Set<DateKey>
  onSelect: (day: DateKey) => void
}

/** Лента дней недели для телефона (раздел 4.6): выбранный день — лаймовая плашка */
export function DayStrip({ days, selected, today, markedDays, onSelect }: DayStripProps) {
  return (
    <div role="tablist" aria-label="День недели" className="grid grid-cols-7 gap-1.5">
      {days.map((day) => {
        const isSelected = day === selected
        const isMarked = markedDays?.has(day) ?? false
        return (
          <button
            key={day}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-label={formatDayLabel(day) + (isMarked ? ', есть запись' : '')}
            onClick={() => onSelect(day)}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control border transition-colors duration-150',
              isSelected
                ? 'border-accent bg-accent text-on-accent'
                : 'border-border bg-surface-1 text-text hover:bg-surface-2',
              // сегодняшний день, пока он не выбран, отмечен лаймовой рамкой
              !isSelected && day === today && 'border-accent/60',
            )}
          >
            <span className={cn('text-xs', isSelected ? 'text-on-accent/70' : 'text-text-muted')}>
              {formatWeekday(day)}
            </span>
            <span className="numeric font-display text-base font-semibold">{dayOfMonth(day)}</span>
            {/* точка «есть запись»; у пустого дня она прозрачная, чтобы высота не менялась */}
            <span
              aria-hidden
              className={cn(
                'size-1 rounded-full',
                !isMarked ? 'bg-transparent' : isSelected ? 'bg-on-accent' : 'bg-accent',
              )}
            />
          </button>
        )
      })}
    </div>
  )
}
