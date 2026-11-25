import type { Membership, MembershipStatus } from '@/api/types'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { diffDays, formatDate, todayKey } from '@/lib/dates'
import { countOf, WORDS } from '@/lib/format'

/** Подпись и цвет бейджа для каждого статуса абонемента (статус вычисляет сервер) */
export const MEMBERSHIP_STATUS: Record<MembershipStatus, { label: string; tone: BadgeTone }> = {
  active: { label: 'Активен', tone: 'accent' },
  upcoming: { label: 'Ещё не начался', tone: 'info' },
  used_up: { label: 'Посещения закончились', tone: 'warning' },
  expired: { label: 'Истёк', tone: 'neutral' },
}

/**
 * Абонемент в виде «пластиковой карты» (раздел 4.6): тариф, статус, срок действия,
 * оставшиеся посещения делениями и сколько дней осталось.
 */
export function MembershipCard({
  membership,
  className,
}: {
  membership: Membership
  className?: string
}) {
  const { tariff, visits_left: visitsLeft, status } = membership
  const today = todayKey()
  // последний день действия тоже считается: если абонемент до сегодня — остался 1 день
  const daysLeft = diffDays(today, membership.end_date) + 1

  return (
    <article
      className={cn(
        'relative overflow-hidden rounded-panel border border-border-strong p-6 sm:p-7',
        // градиент «карты»: от серой поверхности к лаймовому оттенку в правом нижнем углу
        'bg-[linear-gradient(135deg,var(--surface-2)_45%,color-mix(in_srgb,var(--accent)_26%,var(--surface-2)))]',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-text-muted">Абонемент</p>
          <h3 className="mt-1 heading-2">{tariff.name}</h3>
        </div>
        <Badge tone={MEMBERSHIP_STATUS[status].tone}>{MEMBERSHIP_STATUS[status].label}</Badge>
      </div>

      <div className="mt-8">
        {visitsLeft === null || tariff.visits_limit === null ? (
          // visits_left = null в API значит безлимит
          <p className="numeric font-display text-4xl font-bold">Безлимит</p>
        ) : (
          <>
            <p className="numeric font-display text-4xl font-bold">
              {visitsLeft}
              <span className="text-xl font-semibold text-text-muted">
                {' '}
                из {tariff.visits_limit}
              </span>
            </p>
            <p className="mt-1 text-sm text-text-muted">посещений осталось</p>
            {/* по делению на каждое посещение: лаймовые — оставшиеся, серые — потраченные */}
            <div aria-hidden className="mt-4 flex gap-1">
              {Array.from({ length: tariff.visits_limit }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-2 flex-1 rounded-full',
                    i < visitsLeft ? 'bg-accent' : 'bg-text-faint/50',
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3 border-t border-border-strong pt-5">
        <p className="text-text-muted">
          {status === 'upcoming' ? 'Начнётся ' : 'Действует до '}
          <span className="numeric font-semibold text-text">
            {formatDate(status === 'upcoming' ? membership.start_date : membership.end_date)}
          </span>
        </p>
        {(status === 'active' || status === 'used_up') && (
          <p className="numeric font-semibold">{countOf(daysLeft, WORDS.day)} до конца</p>
        )}
      </div>
    </article>
  )
}

export function MembershipCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-panel border border-border bg-surface-1 p-6 sm:p-7', className)}>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-2 h-8 w-48" />
      <Skeleton className="mt-8 h-10 w-36" />
      <Skeleton className="mt-5 h-2 w-full" />
      <Skeleton className="mt-9 h-5 w-full" />
    </div>
  )
}
