import { Inbox, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  /** что можно сделать дальше */
  text?: string
  /** кнопка или ссылка с действием */
  action?: ReactNode
  className?: string
}

/**
 * Состояние «пусто» для списков и экранов (раздел 7.2): вместо пустого места — иконка,
 * понятный текст и действие («На эту неделю занятий нет — посмотрите следующую»).
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  text,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-card border border-dashed border-border-strong px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-surface-2 text-text-muted">
        <Icon aria-hidden className="size-6" />
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
