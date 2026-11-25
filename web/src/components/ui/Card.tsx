import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/**
 * Карточка: поверхность --surface-1, тонкая граница, радиус 16 px.
 * Внутренние отступы задаёт тот, кто использует: <Card className="p-5">.
 */
export function Card({ className, ...rest }: ComponentProps<'div'>) {
  return (
    <div className={cn('rounded-card border border-border bg-surface-1', className)} {...rest} />
  )
}
