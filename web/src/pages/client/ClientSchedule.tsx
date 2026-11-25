import { ScheduleView } from '@/components/domain/ScheduleView'
import { useBookingActions } from '@/components/domain/useBookingActions'

/**
 * Расписание в кабинете клиента (раздел 5.2). Тот же ScheduleView, что на публичной
 * странице, но карточкам переданы обработчики — кнопки «Записаться» и «Отменить» работают.
 */
export function ClientSchedule() {
  const { book, cancel, dialogs } = useBookingActions()

  return (
    <>
      <h1 className="mb-8 heading-1">Расписание</h1>
      <ScheduleView onBook={book} onCancel={cancel} />
      {dialogs}
    </>
  )
}
