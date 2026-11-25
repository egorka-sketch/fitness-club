import { Link } from 'react-router'
import type { Trainer } from '@/api/types'
import { Avatar } from '@/components/ui/Avatar'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { countOf, WORDS } from '@/lib/format'

/** Карточка тренера (раздел 4.6): фото или инициалы, имя, специализация, стаж, пара слов о себе. Ведёт в расписание этого тренера */
export function TrainerCard({ trainer, className }: { trainer: Trainer; className?: string }) {
  return (
    <Link
      to={`/schedule?trainer_id=${trainer.id}`}
      className={cn(
        'flex flex-col rounded-card border border-border bg-surface-1 p-5 transition-colors duration-150 hover:bg-surface-2',
        className,
      )}
    >
      <Avatar name={trainer.name} photoUrl={trainer.photo_url} size="xl" />
      <h3 className="mt-5 heading-3">{trainer.name}</h3>
      <p className="mt-1.5 text-text-muted">{trainer.specialization}</p>
      {trainer.bio && <p className="mt-3 line-clamp-3 text-sm text-text-muted">{trainer.bio}</p>}
      <p className="mt-auto pt-4 text-sm text-text-faint">
        {countOf(trainer.experience_years, WORDS.year)} опыта
      </p>
    </Link>
  )
}

export function TrainerCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('flex flex-col rounded-card border border-border bg-surface-1 p-5', className)}
    >
      <Skeleton className="size-24 rounded-full" />
      <Skeleton className="mt-5 h-7 w-44 max-w-full" />
      <Skeleton className="mt-2 h-5 w-36" />
      <Skeleton className="mt-6 h-4 w-24" />
    </div>
  )
}
