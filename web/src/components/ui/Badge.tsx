import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type BadgeTone = 'neutral' | 'accent' | 'solid' | 'success' | 'warning' | 'danger' | 'info'

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-text-muted',
  accent: 'bg-accent-soft text-accent',
  // сплошной лайм — для единственной метки, которую нужно заметить первой
  solid: 'bg-accent text-on-accent',
  // "/12" — тот же цвет с прозрачностью 12 %: получается мягкая подложка под цветной текст
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  danger: 'bg-danger/12 text-danger',
  info: 'bg-info/12 text-info',
}

interface BadgeProps {
  tone?: BadgeTone
  /** иконка перед текстом */
  icon?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * Бейдж-статус: «Активен», «Отменено», «Вы записаны».
 * Смысл несёт текст, цвет только помогает (раздел 4.7: цвет — не единственный носитель смысла).
 */
export function Badge({ tone = 'neutral', icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3.5',
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
