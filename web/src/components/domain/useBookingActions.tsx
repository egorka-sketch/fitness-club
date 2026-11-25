import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useBookSession, useCancelBooking } from '@/api/queries'
import type { Session } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Modal } from '@/components/ui/Modal'
import { CLUB } from '@/lib/club'
import { addMinutes, dateKeyOf, formatDayLabel, formatTime, minutesUntil } from '@/lib/dates'
import { describeError } from '@/lib/errors'

/*
 * Запись на занятие и отмена записи (docs/frontend-plan.md, раздел 7.1) — в одном месте.
 *
 * Это «свой хук»: функция, которая прячет состояние и логику, нужные сразу нескольким
 * страницам (расписание, главная кабинета, мои записи). Страница получает три вещи:
 *
 *   const { book, cancel, dialogs } = useBookingActions()
 *   …
 *   <SessionCard onBook={book} onCancel={cancel} />
 *   {dialogs}          ← окна подтверждения; их нужно один раз вставить в разметку
 */
export function useBookingActions(): {
  /** открыть подтверждение записи на занятие */
  book: (session: Session) => void
  /** открыть подтверждение отмены своей записи на занятие */
  cancel: (session: Session) => void
  dialogs: ReactNode
} {
  const navigate = useNavigate()
  const bookMutation = useBookSession()
  const cancelMutation = useCancelBooking()

  // Какое окно открыто. null — никакое. В состоянии лежит занятие, о котором идёт речь
  const [toBook, setToBook] = useState<Session | null>(null)
  const [toCancel, setToCancel] = useState<Session | null>(null)
  const [needMembership, setNeedMembership] = useState<string | null>(null)

  const confirmBook = () => {
    if (!toBook) return
    bookMutation.mutate(toBook.id, {
      onSuccess: () => {
        setToBook(null)
        toast.success('Вы записаны')
      },
      onError: (error) => {
        setToBook(null)
        // Таблица lib/errors.ts говорит, как реагировать на каждый code из api.md:
        // no_active_membership и no_visits_left — модалка «Нужен абонемент», остальное — тост.
        // Обновление расписания после ошибки делает сам хук useBookSession.
        const info = describeError(error)
        if (info.reaction.kind === 'modal') setNeedMembership(info.text)
        else toast.error(info.text)
      },
    })
  }

  const confirmCancel = () => {
    const bookingId = toCancel?.my_booking?.id
    if (bookingId === undefined) return
    cancelMutation.mutate(bookingId, {
      onSuccess: () => toast.success('Запись отменена, посещение вернулось в абонемент'),
      onError: (error) => toast.error(describeError(error).text), // например, cancel_too_late
      onSettled: () => setToCancel(null),
    })
  }

  const dialogs = (
    <>
      {/* Второе нажатие записи: «Записаться» → «Подтвердить» */}
      <Modal
        open={toBook !== null}
        onOpenChange={(open) => !open && setToBook(null)}
        title="Записаться на занятие?"
        description={toBook && <BookingSummary session={toBook} />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setToBook(null)}>
              Назад
            </Button>
            <Button loading={bookMutation.isPending} onClick={confirmBook}>
              Подтвердить
            </Button>
          </>
        }
      />

      <ConfirmDialog
        open={toCancel !== null}
        onOpenChange={(open) => !open && setToCancel(null)}
        title="Отменить запись?"
        text={
          toCancel &&
          `${toCancel.class_type.name}, ${formatDayLabel(dateKeyOf(toCancel.starts_at))}, ${formatTime(toCancel.starts_at)}. Посещение вернётся в абонемент.`
        }
        confirmLabel="Отменить запись"
        cancelLabel="Оставить"
        danger
        loading={cancelMutation.isPending}
        onConfirm={confirmCancel}
      />

      <Modal
        open={needMembership !== null}
        onOpenChange={(open) => !open && setNeedMembership(null)}
        title="Нужен абонемент"
        description={needMembership}
        footer={
          <>
            <Button variant="secondary" onClick={() => setNeedMembership(null)}>
              Не сейчас
            </Button>
            <Button
              onClick={() => {
                setNeedMembership(null)
                void navigate('/app/membership')
              }}
            >
              Выбрать тариф
            </Button>
          </>
        }
      />
    </>
  )

  return { book: setToBook, cancel: setToCancel, dialogs }
}

/** Текст подтверждения: что за занятие и до какого времени запись можно отменить */
function BookingSummary({ session }: { session: Session }) {
  // крайний срок отмены — за 2 часа до начала (правило 2 из api.md)
  const deadline = addMinutes(session.starts_at, -CLUB.cancelHours * 60)
  const canStillCancel = minutesUntil(deadline) > 0

  return (
    <>
      <span className="font-semibold text-text">
        {session.class_type.name}, {formatDayLabel(dateKeyOf(session.starts_at))},{' '}
        {formatTime(session.starts_at)}, {session.room}.
      </span>{' '}
      Спишется 1 посещение,{' '}
      {canStillCancel
        ? `отменить можно до ${formatTime(deadline)}.`
        : `отменить запись уже не получится: до начала меньше ${CLUB.cancelHours} часов.`}
    </>
  )
}
