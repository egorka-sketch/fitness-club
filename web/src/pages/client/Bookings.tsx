import { CalendarCheck, History } from 'lucide-react'
import { useState } from 'react'
import { useMyBookings } from '@/api/queries'
import { BookingRow, BookingRowSkeleton } from '@/components/domain/BookingRow'
import { useBookingActions } from '@/components/domain/useBookingActions'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/ui/Tabs'
import type { Session } from '@/api/types'

/** Сколько записей добавляет кнопка «Показать ещё» */
const PAGE = 10

type Scope = 'upcoming' | 'past'

/** Мои записи (раздел 5.2): вкладки «Предстоящие» и «Прошедшие» */
export function Bookings() {
  const [scope, setScope] = useState<Scope>('upcoming')
  const { cancel, dialogs } = useBookingActions()

  return (
    <>
      <h1 className="mb-8 heading-1">Мои записи</h1>
      <Tabs value={scope} onValueChange={(value) => setScope(value as Scope)}>
        <TabsList>
          <TabsTab value="upcoming">Предстоящие</TabsTab>
          <TabsTab value="past">Прошедшие</TabsTab>
        </TabsList>
        <TabsPanel value="upcoming">
          <BookingList scope="upcoming" onCancel={cancel} />
        </TabsPanel>
        <TabsPanel value="past">
          <BookingList scope="past" />
        </TabsPanel>
      </Tabs>
      {dialogs}
    </>
  )
}

/** Список одной вкладки. У каждой вкладки свой счётчик «сколько показано» */
function BookingList({ scope, onCancel }: { scope: Scope; onCancel?: (session: Session) => void }) {
  // «Показать ещё» не листает страницы, а увеличивает limit: список просто становится длиннее
  const [limit, setLimit] = useState(PAGE)
  const bookings = useMyBookings({ scope, limit })

  if (bookings.isPending) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <BookingRowSkeleton key={i} />
        ))}
      </div>
    )
  }
  if (bookings.isError) {
    return <ErrorState error={bookings.error} onRetry={() => void bookings.refetch()} />
  }
  const { items, total } = bookings.data
  if (items.length === 0) {
    return scope === 'upcoming' ? (
      <EmptyState
        icon={CalendarCheck}
        title="Предстоящих записей нет"
        text="Выберите занятие в расписании."
        action={<ButtonLink to="/app/schedule">Открыть расписание</ButtonLink>}
      />
    ) : (
      <EmptyState
        icon={History}
        title="Прошедших занятий пока нет"
        text="Здесь появится история ваших тренировок."
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((booking, i) => (
        <BookingRow
          key={booking.id}
          booking={booking}
          onCancel={onCancel}
          index={Math.min(i, 10)}
        />
      ))}
      {items.length < total && (
        <Button
          variant="secondary"
          className="mt-2 self-center"
          // isPlaceholderData: на экране ещё старый список, а удлинённый уже загружается
          loading={bookings.isPlaceholderData}
          onClick={() => setLimit(limit + PAGE)}
        >
          Показать ещё
        </Button>
      )}
    </div>
  )
}
