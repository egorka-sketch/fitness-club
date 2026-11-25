import { Ticket } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useBuyMembership, useMyMemberships, useTariffs } from '@/api/queries'
import type { Tariff } from '@/api/types'
import { Confetti } from '@/components/domain/Confetti'
import {
  MEMBERSHIP_STATUS,
  MembershipCard,
  MembershipCardSkeleton,
} from '@/components/domain/MembershipCard'
import { TariffCard, TariffCardSkeleton } from '@/components/domain/TariffCard'
import { featuredTariffId } from '@/components/domain/TariffList'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Modal } from '@/components/ui/Modal'
import { addDaysKey, formatDate, formatDateWithYear, todayKey } from '@/lib/dates'
import { describeError } from '@/lib/errors'
import { formatRub } from '@/lib/format'

/** Абонемент (раздел 5.2): текущий, покупка нового, история */
export function MembershipPage() {
  const memberships = useMyMemberships()
  const tariffs = useTariffs()
  const buy = useBuyMembership()

  // Тариф, для которого открыто окно подтверждения; null — окно закрыто
  const [toBuy, setToBuy] = useState<Tariff | null>(null)
  const [celebrating, setCelebrating] = useState(false)

  const items = memberships.data?.items ?? []
  const current = items.find((m) => m.status === 'active' || m.status === 'upcoming')
  const history = items.filter((m) => m !== current)
  // Правило 6: пока есть действующий или будущий абонемент, новый купить нельзя
  const canBuy = memberships.isSuccess && !current

  const confirmBuy = () => {
    if (!toBuy) return
    buy.mutate(toBuy.id, {
      onSuccess: () => {
        toast.success(`Абонемент «${toBuy.name}» оформлен`)
        // конфетти живёт чуть дольше секунды анимации и убирается из разметки
        setCelebrating(true)
        setTimeout(() => setCelebrating(false), 1300)
      },
      onError: (error) => toast.error(describeError(error).text), // например, has_active_membership
      onSettled: () => setToBuy(null),
    })
  }

  return (
    <div className="flex flex-col gap-12">
      <h1 className="heading-1">Абонемент</h1>

      {/* --- Текущий абонемент --- */}
      <section className="max-w-xl">
        {memberships.isPending ? (
          <MembershipCardSkeleton />
        ) : memberships.isError ? (
          <ErrorState error={memberships.error} onRetry={() => void memberships.refetch()} />
        ) : current ? (
          <MembershipCard membership={current} />
        ) : (
          <EmptyState
            icon={Ticket}
            title="Действующего абонемента нет"
            text="Выберите тариф ниже — абонемент начнёт действовать сегодня."
          />
        )}
      </section>

      {/* --- Покупка --- */}
      <section>
        <h2 className="heading-2">Купить абонемент</h2>
        {current && (
          <p className="mt-3 text-text-muted">
            У вас уже есть действующий абонемент. Новый можно оформить, когда он закончится.
          </p>
        )}
        <div className="mt-6 grid gap-4 pt-3 sm:grid-cols-2 xl:grid-cols-4">
          {tariffs.isPending ? (
            Array.from({ length: 4 }, (_, i) => <TariffCardSkeleton key={i} />)
          ) : tariffs.isError ? (
            <ErrorState
              error={tariffs.error}
              onRetry={() => void tariffs.refetch()}
              className="sm:col-span-2 xl:col-span-4"
            />
          ) : (
            tariffs.data.items.map((tariff) => {
              const featured = tariff.id === featuredTariffId(tariffs.data.items)
              return (
                <TariffCard
                  key={tariff.id}
                  tariff={tariff}
                  featured={featured}
                  action={
                    <Button
                      variant={featured ? 'primary' : 'secondary'}
                      fullWidth
                      disabled={!canBuy}
                      onClick={() => setToBuy(tariff)}
                    >
                      Оформить
                    </Button>
                  }
                />
              )
            })
          )}
        </div>
      </section>

      {/* --- История --- */}
      {history.length > 0 && (
        <section>
          <h2 className="mb-6 heading-2">История</h2>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface-1">
            {history.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4"
              >
                <div>
                  <p className="font-semibold">{m.tariff.name}</p>
                  <p className="numeric text-sm text-text-muted">
                    {formatDate(m.start_date)} – {formatDateWithYear(m.end_date)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="numeric text-text-muted">{formatRub(m.price)}</span>
                  <Badge tone={MEMBERSHIP_STATUS[m.status].tone}>
                    {MEMBERSHIP_STATUS[m.status].label}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal
        open={toBuy !== null}
        onOpenChange={(open) => !open && setToBuy(null)}
        title={toBuy ? `Оформить тариф «${toBuy.name}» за ${formatRub(toBuy.price)}?` : ''}
        description={
          toBuy &&
          // последний день действия: сегодня + срок − 1 (правило 6 из api.md)
          `Абонемент начнёт действовать сегодня, до ${formatDate(addDaysKey(todayKey(), toBuy.duration_days - 1))}.`
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setToBuy(null)}>
              Назад
            </Button>
            <Button loading={buy.isPending} onClick={confirmBuy}>
              Оформить
            </Button>
          </>
        }
      />
      {celebrating && <Confetti />}
    </div>
  )
}
