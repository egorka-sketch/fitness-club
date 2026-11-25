import { CalendarX, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useClassTypes, useSessions, useTrainers } from '@/api/queries'
import type { Session } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { classColor } from '@/lib/classColors'
import { cn } from '@/lib/cn'
import {
  addDaysKey,
  dateKeyOf,
  formatDate,
  formatDayLabel,
  todayKey,
  weekDays,
  weekStartKey,
  type DateKey,
} from '@/lib/dates'
import { DayStrip } from './DayStrip'
import { SessionCard, SessionCardSkeleton } from './SessionCard'
import { WeekSchedule } from './WeekSchedule'

interface ScheduleViewProps {
  onBook?: (session: Session) => void
  onCancel?: (session: Session) => void
  /** админ: отменить занятие целиком */
  onCancelSession?: (session: Session) => void
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

/** Число из параметра адреса или undefined: "3" → 3, null и "abc" → undefined */
function numberParam(value: string | null): number | undefined {
  const number = Number(value)
  return value && Number.isInteger(number) && number > 0 ? number : undefined
}

/*
 * Расписание на неделю с фильтрами (раздел 5.1, /schedule). Один компонент на два экрана:
 * публичное расписание и расписание в кабинете клиента.
 *
 * Выбранная неделя и фильтры хранятся не в состоянии компонента, а в адресе страницы:
 *   /schedule?week=2026-11-16&class_type_id=2&trainer_id=3
 * Поэтому ссылкой можно поделиться, а кнопка «Назад» возвращает прошлый фильтр.
 *
 * Меньше 1024 px — лента дней и список карточек выбранного дня, от 1024 px — недельная
 * сетка (раздел 8). Обе вёрстки лежат в разметке, лишнюю прячет CSS.
 */
export function ScheduleView({ onBook, onCancel, onCancelSession }: ScheduleViewProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const today = todayKey()

  // --- что выбрано: читаем из адреса ---
  const weekParam = searchParams.get('week')
  const weekStart = weekStartKey(weekParam && DATE_KEY.test(weekParam) ? weekParam : today)
  const days = weekDays(weekStart)
  const classTypeId = numberParam(searchParams.get('class_type_id'))
  const trainerId = numberParam(searchParams.get('trainer_id'))

  /** Меняет один параметр адреса, остальные оставляет как были; undefined — убрать параметр */
  const setParam = (key: string, value: string | undefined) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === undefined) next.delete(key)
        else next.set(key, value)
        return next
      },
      // replace: переключение фильтра не плодит записи в истории браузера
      { replace: true },
    )
  }
  const goToWeek = (start: DateKey) =>
    setParam('week', start === weekStartKey(today) ? undefined : start)

  // --- выбранный день (только для телефона) ---
  const [pickedDay, setPickedDay] = useState<DateKey>(today)
  // Если выбранный день не из показанной недели (неделю перелистнули), берём сегодня или понедельник
  const selectedDay = days.includes(pickedDay) ? pickedDay : days.includes(today) ? today : days[0]!

  // --- данные ---
  const classTypes = useClassTypes()
  const trainers = useTrainers()
  const sessions = useSessions({
    from: days[0]!,
    to: days[6]!,
    class_type_id: classTypeId,
    trainer_id: trainerId,
    include_cancelled: true,
  })
  const items = sessions.data?.items
  const daySessions = items?.filter((s) => dateKeyOf(s.starts_at) === selectedDay)
  // дни, на которые у клиента есть запись, — для точек в ленте дней
  const markedDays = new Set(
    items?.filter((s) => s.my_booking?.status === 'booked').map((s) => dateKeyOf(s.starts_at)),
  )
  const hasFilters = classTypeId !== undefined || trainerId !== undefined

  return (
    <div className="flex flex-col gap-6">
      {/* --- Навигация по неделям --- */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Предыдущая неделя"
            onClick={() => goToWeek(addDaysKey(weekStart, -7))}
            className="grid size-11 place-items-center rounded-control border border-border-strong bg-surface-2 hover:bg-surface-3"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Следующая неделя"
            onClick={() => goToWeek(addDaysKey(weekStart, 7))}
            className="grid size-11 place-items-center rounded-control border border-border-strong bg-surface-2 hover:bg-surface-3"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        <p className="numeric font-display text-lg font-semibold sm:text-xl">
          {formatDate(days[0]!)} – {formatDate(days[6]!)}
        </p>
        {!days.includes(today) && (
          <Button variant="ghost" size="sm" onClick={() => goToWeek(weekStartKey(today))}>
            Сегодня
          </Button>
        )}
      </div>

      {/* --- Фильтры: чипы видов занятий и список тренеров --- */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 scrollbar-none flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
          {classTypes.isPending ? (
            Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-full" />
            ))
          ) : (
            <>
              <FilterChip
                active={classTypeId === undefined}
                onClick={() => setParam('class_type_id', undefined)}
              >
                Все занятия
              </FilterChip>
              {classTypes.data?.items.map((type) => (
                <FilterChip
                  key={type.id}
                  active={classTypeId === type.id}
                  dotColor={classColor(type.color)}
                  onClick={() =>
                    setParam('class_type_id', classTypeId === type.id ? undefined : String(type.id))
                  }
                >
                  {type.name}
                </FilterChip>
              ))}
            </>
          )}
        </div>
        <Select
          aria-label="Тренер"
          className="lg:w-60"
          value={trainerId === undefined ? 'all' : String(trainerId)}
          onValueChange={(value) => setParam('trainer_id', value === 'all' ? undefined : value)}
          options={[
            { value: 'all', label: 'Все тренеры' },
            ...(trainers.data?.items.map((t) => ({ value: String(t.id), label: t.name })) ?? []),
          ]}
        />
      </div>

      {/* --- Содержимое: ошибка, пусто или расписание --- */}
      {sessions.isError ? (
        <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
      ) : items?.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title={hasFilters ? 'По этим фильтрам занятий нет' : 'На эту неделю занятий нет'}
          text={
            hasFilters
              ? 'Сбросьте фильтры или посмотрите другую неделю.'
              : 'Посмотрите следующую — расписание уже составлено.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={() => setSearchParams({}, { replace: true })}>
                Сбросить фильтры
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => goToWeek(addDaysKey(weekStart, 7))}>
                Следующая неделя
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Телефон и планшет */}
          <div className="flex flex-col gap-4 lg:hidden">
            <DayStrip
              days={days}
              selected={selectedDay}
              today={today}
              markedDays={markedDays}
              onSelect={setPickedDay}
            />
            <h2 className="text-lg font-semibold first-letter:uppercase">
              {formatDayLabel(selectedDay)}
            </h2>
            {daySessions === undefined ? (
              Array.from({ length: 4 }, (_, i) => <SessionCardSkeleton key={i} />)
            ) : daySessions.length === 0 ? (
              <EmptyState
                icon={CalendarX}
                title="В этот день занятий нет"
                text="Выберите другой день недели."
              />
            ) : (
              daySessions.map((session, i) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  index={i}
                  onBook={onBook}
                  onCancel={onCancel}
                  onCancelSession={onCancelSession}
                />
              ))
            )}
          </div>

          {/* Десктоп */}
          <div className="max-lg:hidden">
            <WeekSchedule
              days={days}
              today={today}
              sessions={items}
              onBook={onBook}
              onCancel={onCancel}
              onCancelSession={onCancelSession}
            />
          </div>
        </>
      )}
    </div>
  )
}

/** Чип-фильтр: круглая кнопка с цветной точкой вида занятий */
function FilterChip({
  active,
  dotColor,
  onClick,
  children,
}: {
  active: boolean
  dotColor?: string
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-150',
        active
          ? 'border-accent bg-accent-soft text-text'
          : 'border-border-strong bg-surface-1 text-text-muted hover:text-text',
      )}
    >
      {dotColor && (
        <span aria-hidden className="size-2 rounded-full" style={{ background: dotColor }} />
      )}
      {children}
    </button>
  )
}
