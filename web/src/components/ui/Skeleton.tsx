import { cn } from '@/lib/cn'

/**
 * «Скелетон» — серая плашка на месте содержимого, пока данные загружаются.
 * Размер задаётся классами так, чтобы повторять форму настоящего элемента:
 *   <Skeleton className="h-5 w-40" />
 *   <Skeleton className="size-14 rounded-full" />   — круг на месте аватара
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton', className)} />
}
