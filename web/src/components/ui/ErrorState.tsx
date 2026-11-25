import { RotateCcw, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { describeError } from '@/lib/errors'
import { Button } from './Button'

interface ErrorStateProps {
  /** пойманная ошибка запроса: текст для пользователя берётся из таблицы lib/errors.ts */
  error?: unknown
  title?: string
  /** что сделать по кнопке «Повторить»: обычно refetch() из useQuery */
  onRetry?: () => void
  className?: string
}

/** Состояние «ошибка» для списков и экранов (раздел 7.2): что случилось и кнопка «Повторить» */
export function ErrorState({
  error,
  title = 'Не удалось загрузить данные',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center rounded-card border border-danger/30 bg-danger/5 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-danger/12 text-danger">
        <TriangleAlert aria-hidden className="size-6" />
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {error !== undefined && (
        <p className="mt-1 max-w-sm text-text-muted">{describeError(error).text}</p>
      )}
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          <RotateCcw aria-hidden className="size-4" />
          Повторить
        </Button>
      )}
    </div>
  )
}
