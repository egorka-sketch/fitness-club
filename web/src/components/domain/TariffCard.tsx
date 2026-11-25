import type { ReactNode } from 'react'
import type { Tariff } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { countOf, formatRub, WORDS } from '@/lib/format'

interface TariffCardProps {
  tariff: Tariff
  /** выделить лаймовой рамкой и бейджем «Выбор большинства» */
  featured?: boolean
  /** кнопка под ценой: на лендинге «Оформить», в кабинете — покупка */
  action?: ReactNode
  className?: string
}

/** Карточка тарифа (раздел 4.6): крупная цена, срок, лимит посещений, кнопка */
export function TariffCard({ tariff, featured = false, action, className }: TariffCardProps) {
  return (
    <article
      className={cn(
        'relative flex flex-col rounded-card border bg-surface-1 p-6',
        featured ? 'border-accent' : 'border-border',
        className,
      )}
    >
      {featured && (
        <Badge tone="solid" className="absolute -top-3 left-6">
          Выбор большинства
        </Badge>
      )}
      <h3 className="heading-3">{tariff.name}</h3>
      <p className="mt-2 min-h-12 text-text-muted">{tariff.description}</p>

      <p className="mt-5 numeric font-display text-4xl font-bold">{formatRub(tariff.price)}</p>

      <ul className="mt-5 flex flex-col gap-2.5 text-text-muted">
        <li className="flex items-center justify-between gap-3">
          Срок
          <span className="font-semibold text-text">
            {countOf(tariff.duration_days, WORDS.day)}
          </span>
        </li>
        <li className="flex items-center justify-between gap-3">
          Посещения
          {/* visits_limit = null в API значит «без лимита» */}
          {tariff.visits_limit === null ? (
            <Badge tone="info">Безлимит</Badge>
          ) : (
            <span className="font-semibold text-text">{tariff.visits_limit}</span>
          )}
        </li>
      </ul>

      {action && <div className="mt-auto pt-6">{action}</div>}
    </article>
  )
}

export function TariffCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('flex flex-col rounded-card border border-border bg-surface-1 p-6', className)}
    >
      <Skeleton className="h-7 w-32" />
      <Skeleton className="mt-3 h-10 w-full" />
      <Skeleton className="mt-5 h-10 w-40" />
      <Skeleton className="mt-6 h-5 w-full" />
      <Skeleton className="mt-3 h-5 w-full" />
      <Skeleton className="mt-6 h-11 w-full" />
    </div>
  )
}
