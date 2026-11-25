import { useTrainers } from '@/api/queries'
import { TrainerCard, TrainerCardSkeleton } from '@/components/domain/TrainerCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'

/** Сетка тренеров (раздел 5.1): GET /api/trainers */
export function Trainers() {
  const trainers = useTrainers()

  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="heading-1">Тренеры</h1>
      <p className="mt-3 mb-8 max-w-2xl text-text-muted">
        Откройте профиль тренера, чтобы увидеть его занятия на ближайшие две недели.
      </p>

      {trainers.isError ? (
        <ErrorState error={trainers.error} onRetry={() => void trainers.refetch()} />
      ) : trainers.data?.items.length === 0 ? (
        <EmptyState
          title="Тренеров пока нет"
          text="Команда клуба скоро появится на этой странице."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trainers.isPending
            ? Array.from({ length: 6 }, (_, i) => <TrainerCardSkeleton key={i} />)
            : trainers.data.items.map((trainer) => (
                <TrainerCard key={trainer.id} trainer={trainer} />
              ))}
        </div>
      )}
    </div>
  )
}
