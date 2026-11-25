import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** Общий вид полей ввода: Input, Textarea и Select выглядят одинаково */
export function controlClass(invalid?: boolean): string {
  return cn(
    'w-full rounded-control border bg-surface-2 px-3.5 text-text transition-colors duration-150',
    'placeholder:text-text-faint disabled:cursor-not-allowed disabled:opacity-50',
    invalid ? 'border-danger' : 'border-border-strong hover:border-text-faint',
  )
}

interface InputProps extends ComponentProps<'input'> {
  /** поле с ошибкой: красная рамка */
  invalid?: boolean
}

export function Input({ invalid, className, ...rest }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(controlClass(invalid), 'h-11', className)}
      {...rest}
    />
  )
}
