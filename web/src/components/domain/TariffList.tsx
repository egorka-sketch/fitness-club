import { useAuth } from '@/app/auth'
import { useTariffs } from '@/api/queries'
import type { Tariff } from '@/api/types'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { TariffCard, TariffCardSkeleton } from './TariffCard'

/**
 * Какой тариф выделить как «Выбор большинства»: средний по цене.
 * Список приходит по возрастанию цены, поэтому это элемент из середины.
 */
export function featuredTariffId(tariffs: Tariff[]): number | undefined {
  return tariffs.length >= 3 ? tariffs[Math.floor(tariffs.length / 2)]?.id : undefined
}

// На телефоне карточки листаются вбок (каждая шириной 78 % экрана), от 1024 px стоят в ряд
const ROW =
  'scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pt-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0'
const CELL = 'w-[78%] shrink-0 snap-start sm:w-80 lg:w-auto'

/** Ряд тарифов для лендинга и страницы «Тарифы» со всеми состояниями: загрузка, ошибка, пусто */
export function TariffList() {
  const { user } = useAuth()
  const tariffs = useTariffs()

  if (tariffs.isPending) {
    return (
      <div className={ROW}>
        {Array.from({ length: 4 }, (_, i) => (
          <TariffCardSkeleton key={i} className={CELL} />
        ))}
      </div>
    )
  }
  if (tariffs.isError) {
    return <ErrorState error={tariffs.error} onRetry={() => void tariffs.refetch()} />
  }
  const items = tariffs.data.items
  if (items.length === 0) {
    return <EmptyState title="Тарифы скоро появятся" text="Загляните чуть позже." />
  }

  const featuredId = featuredTariffId(items)
  // Кнопка «Оформить» (раздел 5.1): гость сначала регистрируется, клиент идёт в кабинет.
  // Тренеру и админу абонемент не нужен — кнопки нет.
  const buyLink = !user
    ? '/register?next=/app/membership'
    : user.role === 'client'
      ? '/app/membership'
      : null

  return (
    <div className={ROW}>
      {items.map((tariff) => (
        <TariffCard
          key={tariff.id}
          tariff={tariff}
          featured={tariff.id === featuredId}
          className={CELL}
          action={
            buyLink && (
              <ButtonLink
                to={buyLink}
                variant={tariff.id === featuredId ? 'primary' : 'secondary'}
                fullWidth
              >
                Оформить
              </ButtonLink>
            )
          }
        />
      ))}
    </div>
  )
}
