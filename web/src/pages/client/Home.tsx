import { CalendarCheck, CalendarX, Ticket } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/auth'
import { useMyBookings, useMyMemberships, useSessions } from '@/api/queries'
import { BookingRow, BookingRowSkeleton } from '@/components/domain/BookingRow'
import { MembershipCard, MembershipCardSkeleton } from '@/components/domain/MembershipCard'
import { SessionCard, SessionCardSkeleton } from '@/components/domain/SessionCard'
import { useBookingActions } from '@/components/domain/useBookingActions'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { formatDayLabel, minutesUntil, todayKey } from '@/lib/dates'
import { firstName } from '@/lib/format'
import { spotsLeft } from '@/lib/session'

/** Главная кабинета клиента (раздел 5.2): абонемент, ближайшие записи, сегодня в клубе */
export function Home() {
  const { user } = useAuth()
  const today = todayKey()
  const { book, cancel, dialogs } = useBookingActions()

  const memberships = useMyMemberships()
  const bookings = useMyBookings({ scope: 'upcoming', limit: 3 })
  const sessions = useSessions({ from: today, to: today })

  // Текущий абонемент — действующий или будущий. Сервер ставит такой первым в списке
  const current = memberships.data?.items.find(
    (m) => m.status === 'active' || m.status === 'upcoming',
  )
  // В «ближайших» только действующие записи: отменённые видны на странице «Мои записи»
  const upcoming = bookings.data?.items.filter((b) => b.status === 'booked')
  // «Сегодня в клубе»: занятия, которые ещё не начались и где остались места
  const todayOpen = sessions.data?.items.filter(
    (s) => minutesUntil(s.starts_at) > 0 && (spotsLeft(s) > 0 || s.my_booking),
  )

  return (
    <div className="flex flex-col gap-10">
      <header>
        <h1 className="heading-1">Привет, {user ? firstName(user.name) : ''} 👋</h1>
        <p className="mt-2 text-text-muted first-letter:uppercase">{formatDayLabel(today)}</p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,26rem)_1fr]">
        {/* --- Абонемент --- */}
        <section aria-label="Абонемент">
          {memberships.isPending ? (
            <MembershipCardSkeleton />
          ) : memberships.isError ? (
            <ErrorState error={memberships.error} onRetry={() => void memberships.refetch()} />
          ) : current ? (
            <Link to="/app/membership" className="block rounded-panel">
              <MembershipCard membership={current} />
            </Link>
          ) : (
            <EmptyState
              icon={Ticket}
              title="Оформите абонемент, чтобы записываться"
              text="Без абонемента запись на занятия недоступна."
              action={<ButtonLink to="/app/membership">Выбрать тариф</ButtonLink>}
            />
          )}
        </section>

        {/* --- Ближайшие записи --- */}
        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="heading-3">Ближайшие записи</h2>
            <Link
              to="/app/bookings"
              className="shrink-0 rounded-sm font-semibold whitespace-nowrap text-accent hover:text-accent-hover"
            >
              Все записи
            </Link>
          </div>
          <div className="flex flex-col gap-3">
            {bookings.isPending ? (
              Array.from({ length: 2 }, (_, i) => <BookingRowSkeleton key={i} />)
            ) : bookings.isError ? (
              <ErrorState error={bookings.error} onRetry={() => void bookings.refetch()} />
            ) : upcoming?.length === 0 ? (
              <EmptyState
                icon={CalendarCheck}
                title="Записей пока нет"
                text="Выберите занятие в расписании — запись занимает два нажатия."
                action={
                  <ButtonLink to="/app/schedule" variant="secondary">
                    Открыть расписание
                  </ButtonLink>
                }
              />
            ) : (
              upcoming?.map((booking, i) => (
                <BookingRow key={booking.id} booking={booking} onCancel={cancel} index={i} />
              ))
            )}
          </div>
        </section>
      </div>

      {/* --- Сегодня в клубе --- */}
      <section>
        <h2 className="mb-4 heading-3">Сегодня в клубе</h2>
        <div className="flex flex-col gap-3">
          {sessions.isPending ? (
            Array.from({ length: 3 }, (_, i) => <SessionCardSkeleton key={i} />)
          ) : sessions.isError ? (
            <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
          ) : todayOpen?.length === 0 ? (
            <EmptyState
              icon={CalendarX}
              title="На сегодня свободных занятий не осталось"
              text="Посмотрите расписание на завтра."
              action={
                <ButtonLink to="/app/schedule" variant="secondary">
                  Открыть расписание
                </ButtonLink>
              }
            />
          ) : (
            todayOpen?.map((session, i) => (
              <SessionCard
                key={session.id}
                session={session}
                index={i}
                onBook={book}
                onCancel={cancel}
              />
            ))
          )}
        </div>
      </section>

      {dialogs}
    </div>
  )
}
