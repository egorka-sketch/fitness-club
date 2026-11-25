import type { ComponentProps } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cn } from '@/lib/cn'
import { Spinner } from './Spinner'

/*
 * Кнопка дизайн-системы (docs/frontend-plan.md, раздел 4.6).
 * Button — настоящая <button>, ButtonLink — ссылка, которая выглядит как кнопка
 * (для переходов между страницами: «Записаться» → /schedule).
 */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'relative inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors duration-150 select-none disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  // Лайм с тёмным текстом и «свечением» — главный призыв на экране
  primary:
    'bg-accent text-on-accent shadow-glow hover:bg-accent-hover active:bg-accent-press disabled:shadow-none',
  secondary: 'border border-border-strong bg-surface-2 text-text hover:bg-surface-3',
  ghost: 'text-text hover:bg-surface-2',
  danger: 'bg-danger text-on-accent hover:brightness-110 active:brightness-95',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm', // 36 px
  md: 'h-11 px-5 text-[15px]', // 44 px — минимальная зона нажатия на телефоне
  lg: 'h-13 px-7 text-base', // 52 px
}

interface ButtonStyle {
  variant?: ButtonVariant
  size?: ButtonSize
  /** растянуть на всю ширину родителя */
  fullWidth?: boolean
}

/** Собирает классы кнопки. Вынесено в функцию, чтобы Button и ButtonLink выглядели одинаково */
export function buttonClass(
  { variant = 'primary', size = 'md', fullWidth = false }: ButtonStyle,
  className?: string,
): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className)
}

interface ButtonProps extends ComponentProps<'button'>, ButtonStyle {
  /** идёт запрос: кнопка неактивна, внутри крутится спиннер */
  loading?: boolean
}

export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  disabled,
  className,
  children,
  type = 'button', // по умолчанию кнопка не отправляет форму; для отправки пишем type="submit"
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, fullWidth }, className)}
      {...rest}
    >
      {/* Во время загрузки текст не убираем, а делаем невидимым: ширина кнопки не прыгает */}
      <span className={cn('inline-flex items-center gap-2', loading && 'invisible')}>
        {children}
      </span>
      {loading && <Spinner className="absolute" />}
    </button>
  )
}

type ButtonLinkProps = LinkProps & ButtonStyle

export function ButtonLink({ variant, size, fullWidth, className, ...rest }: ButtonLinkProps) {
  return <Link className={buttonClass({ variant, size, fullWidth }, className)} {...rest} />
}
