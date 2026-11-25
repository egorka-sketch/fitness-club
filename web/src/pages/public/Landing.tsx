import { CalendarX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useClassTypes, useSessions, useTariffs, useTrainers } from '@/api/queries'
import { PulseLine } from '@/components/brand/PulseLine'
import { ClassTypeCard } from '@/components/domain/ClassTypeCard'
import { SessionCard, SessionCardSkeleton } from '@/components/domain/SessionCard'
import { TariffList } from '@/components/domain/TariffList'
import { TrainerCard, TrainerCardSkeleton } from '@/components/domain/TrainerCard'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { addDaysKey, minutesUntil, todayKey } from '@/lib/dates'
import { countOf, formatRub, WORDS } from '@/lib/format'

/*
 * Лендинг (docs/frontend-plan.md, раздел 5.1). Страница собрана из секций сверху вниз;
 * каждая секция — отдельная функция ниже. Все числа и списки приходят из API,
 * в коде страницы зашиты только тексты.
 */
export function Landing() {
  return (
    <>
      <Hero />
      <ClassTypesSection />
      <UpcomingSection />
      <TrainersSection />
      <Section
        id="pricing"
        title="Тарифы"
        text="Цены как есть. Абонемент начинает действовать в день оформления."
      >
        <TariffList />
      </Section>
      <HowItWorks />
      <FinalCta />
    </>
  )
}

/** Общая обёртка секции: отступы 64 px на телефоне и 112 px на десктопе (раздел 4.4), заголовок */
function Section({
  id,
  title,
  text,
  action,
  children,
}: {
  id?: string
  title: string
  text?: string
  /** ссылка справа от заголовка, например «Всё расписание» */
  action?: ReactNode
  children: ReactNode
}) {
  return (
    // scroll-mt: при переходе по якорю #pricing заголовок не прячется под прилипшей шапкой
    <section id={id} className="container-page scroll-mt-16 py-16 lg:py-28">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 lg:mb-10">
        <div>
          <h2 className="heading-1">{title}</h2>
          {text && <p className="mt-3 max-w-2xl text-text-muted">{text}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

// ---------- 1. Hero ----------

function Hero() {
  const classTypes = useClassTypes()
  const trainers = useTrainers()
  const tariffs = useTariffs()
  // тарифы приходят по возрастанию цены: первый — самый дешёвый
  const minPrice = tariffs.data?.items[0]?.price

  return (
    <section className="relative overflow-hidden border-b border-border">
      {/* Слои фона (раздел 4.4): сетка, лаймовое пятно, шум */}
      <div aria-hidden className="absolute inset-0 bg-grid opacity-50" />
      <div aria-hidden className="absolute -top-1/3 right-[-20%] size-[90vmax] bg-glow" />
      <div aria-hidden className="absolute inset-0 bg-noise opacity-[0.035]" />

      {/* min-h: первый экран целиком за вычетом шапки (64 px) */}
      <div className="relative container-page flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-16">
        {/* Линия пульса: на десктопе справа от заголовка, на телефоне — над ним */}
        <PulseLine
          mode="draw"
          className="mb-8 w-full lg:absolute lg:top-1/2 lg:right-0 lg:mb-0 lg:w-[58%] lg:-translate-y-1/2"
        />

        <div className="relative max-w-3xl">
          <h1 className="heading-display">
            Тренируйся
            <br />
            в ритме
            <br />
            Импульса
          </h1>
          <p className="mt-6 max-w-xl text-lg text-text-muted">
            Групповые тренировки в Самаре — запись онлайн за 10 секунд.
          </p>

          {/* Две кнопки под разные намерения (раздел 4.1) */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/schedule" size="lg">
              Записаться на занятие
            </ButtonLink>
            {/* обычная ссылка-якорь: прокручивает к секции с id="pricing" на этой же странице */}
            <ButtonLink to="/#pricing" variant="secondary" size="lg">
              Смотреть тарифы
            </ButtonLink>
          </div>

          {/* Чипы с настоящими числами из API */}
          <ul className="mt-10 flex flex-wrap gap-2.5">
            <HeroChip value={classTypes.data && countOf(classTypes.data.total, WORDS.classType)} />
            <HeroChip value={trainers.data && countOf(trainers.data.total, WORDS.trainer)} />
            <HeroChip value={minPrice !== undefined ? `от ${formatRub(minPrice)}` : undefined} />
          </ul>
        </div>
      </div>
    </section>
  )
}

/** Чип в hero. Пока число не пришло — скелетон того же размера */
function HeroChip({ value }: { value: string | undefined }) {
  if (value === undefined) {
    return (
      <li>
        <Skeleton className="h-10 w-36 rounded-full" />
      </li>
    )
  }
  return (
    <li className="inline-flex h-10 items-center gap-2.5 rounded-full border border-border-strong bg-surface-1/80 px-4 text-[15px] font-semibold">
      <span aria-hidden className="size-2 rounded-full bg-accent" />
      {value}
    </li>
  )
}

// ---------- 2. Направления ----------

function ClassTypesSection() {
  const classTypes = useClassTypes()

  return (
    <Section title="Направления" text="Нажмите на направление — откроется расписание только с ним.">
      {classTypes.isError ? (
        <ErrorState error={classTypes.error} onRetry={() => void classTypes.refetch()} />
      ) : classTypes.data?.items.length === 0 ? (
        <EmptyState title="Направления скоро появятся" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classTypes.isPending
            ? Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-40 rounded-card" />
              ))
            : classTypes.data.items.map((type) => <ClassTypeCard key={type.id} classType={type} />)}
        </div>
      )}
    </Section>
  )
}

// ---------- 3. Ближайшие занятия ----------

function UpcomingSection() {
  const today = todayKey()
  const sessions = useSessions({ from: today, to: addDaysKey(today, 6) })
  // первые 6 занятий, которые ещё не начались
  const upcoming = sessions.data?.items.filter((s) => minutesUntil(s.starts_at) > 0).slice(0, 6)

  return (
    <Section
      title="Ближайшие занятия"
      action={
        <ButtonLink to="/schedule" variant="secondary">
          Всё расписание
        </ButtonLink>
      }
    >
      <div className="flex flex-col gap-3">
        {sessions.isError ? (
          <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
        ) : upcoming === undefined ? (
          Array.from({ length: 4 }, (_, i) => <SessionCardSkeleton key={i} />)
        ) : upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title="На ближайшую неделю занятий нет"
            text="Расписание на следующие недели — на отдельной странице."
            action={
              <ButtonLink to="/schedule" variant="secondary">
                Открыть расписание
              </ButtonLink>
            }
          />
        ) : (
          upcoming.map((session, i) => (
            <SessionCard key={session.id} session={session} showDate index={i} />
          ))
        )}
      </div>
    </Section>
  )
}

// ---------- 4. Тренеры ----------

function TrainersSection() {
  const trainers = useTrainers()
  // карточка в ленте: 72 % ширины экрана на телефоне, 288 px от 640 px
  const cell = 'w-[72%] shrink-0 snap-start sm:w-72'

  return (
    <Section
      title="Тренеры"
      action={
        <Link
          to="/trainers"
          className="rounded-sm font-semibold text-accent hover:text-accent-hover"
        >
          Все тренеры
        </Link>
      }
    >
      {trainers.isError ? (
        <ErrorState error={trainers.error} onRetry={() => void trainers.refetch()} />
      ) : (
        // Горизонтальная лента с прокруткой. Отрицательные поля выводят её за край контейнера,
        // чтобы карточки уезжали прямо под край экрана
        <div className="-mx-4 scrollbar-none flex snap-x gap-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          {trainers.isPending
            ? Array.from({ length: 4 }, (_, i) => <TrainerCardSkeleton key={i} className={cell} />)
            : trainers.data.items.map((trainer) => (
                <TrainerCard key={trainer.id} trainer={trainer} className={cell} />
              ))}
        </div>
      )}
    </Section>
  )
}

// ---------- 6. Как это работает ----------

const STEPS = [
  {
    title: 'Регистрация',
    text: 'ФИО, email и пароль — меньше минуты. Телефон можно добавить позже.',
  },
  {
    title: 'Абонемент',
    text: 'Выберите тариф в кабинете. Он начнёт действовать в тот же день.',
  },
  {
    title: 'Запись',
    text: 'Откройте расписание и нажмите «Записаться». Место закрепится за вами.',
  },
]

function HowItWorks() {
  return (
    <Section title="Как это работает">
      <ol className="grid gap-4 lg:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="rounded-card border border-border bg-surface-1 p-6">
            <p aria-hidden className="numeric text-6xl font-extrabold text-accent">
              {i + 1}
            </p>
            <h3 className="mt-4 heading-3">{step.title}</h3>
            <p className="mt-2 text-text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  )
}

// ---------- 7. Финальный призыв ----------

function FinalCta() {
  return (
    <section className="bg-accent text-on-accent">
      <div className="container-page flex flex-col items-start gap-6 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-20">
        <h2 className="max-w-2xl heading-1">Первая тренировка — уже на этой неделе</h2>
        {/* На лаймовом фоне лаймовая кнопка не видна, поэтому здесь она тёмная */}
        <Link
          to="/schedule"
          className="inline-flex h-13 shrink-0 items-center rounded-control bg-on-accent px-7 font-semibold text-text transition-opacity hover:opacity-85"
        >
          Выбрать занятие
        </Link>
      </div>
    </section>
  )
}
