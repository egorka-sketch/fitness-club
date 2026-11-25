import { cn } from '@/lib/cn'

/**
 * Знак: пик кардиограммы в лаймовом квадрате со скруглением (тот же рисунок, что в favicon.svg).
 * Размер задаёт тот, кто использует: <LogoMark className="size-8" />
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('shrink-0', className)}>
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M5 17h6l2.5-7 4.5 13 3-9 1.5 3H27"
        fill="none"
        stroke="var(--on-accent)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

interface LogoProps {
  /** md — шапка и меню, lg — панель на странице входа */
  size?: 'md' | 'lg'
  className?: string
}

/** Логотип: знак и слово «ИМПУЛЬС» шрифтом Unbounded (раздел 4.6) */
export function Logo({ size = 'md', className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={size === 'lg' ? 'size-10' : 'size-8'} />
      <span
        className={cn(
          'font-display font-bold tracking-tight uppercase',
          size === 'lg' ? 'text-2xl' : 'text-lg',
        )}
      >
        Импульс
      </span>
    </span>
  )
}
