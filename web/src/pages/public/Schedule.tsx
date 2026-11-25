import { ScheduleView } from '@/components/domain/ScheduleView'
import { useBookingActions } from '@/components/domain/useBookingActions'
import { CLUB } from '@/lib/club'

/** Публичное расписание (раздел 5.1). Вся логика — в ScheduleView: он же работает в кабинете клиента */
export function Schedule() {
  // Вошедший клиент может записаться прямо отсюда; гостю карточка покажет ссылку на вход
  const { book, cancel, dialogs } = useBookingActions()

  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="heading-1">Расписание</h1>
      <p className="mt-3 mb-8 max-w-2xl text-text-muted">
        Запись списывает одно посещение из абонемента. Отменить запись можно не позже чем за{' '}
        {CLUB.cancelHours} часа до начала — посещение вернётся.
      </p>
      <ScheduleView onBook={book} onCancel={cancel} />
      {dialogs}
    </div>
  )
}
