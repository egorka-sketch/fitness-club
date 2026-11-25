import * as RadixSelect from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { controlClass } from './Input'

export interface SelectOption {
  value: string
  label: string
}

interface SelectProps {
  id?: string
  value: string | undefined
  onValueChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  className?: string
  /** подпись для экранного доступа, когда рядом нет видимой подписи */
  'aria-label'?: string
}

/*
 * Выпадающий список на Radix Select: открытие, стрелки, поиск по первым буквам и Esc
 * работают из коробки, мы задаём только внешний вид.
 * Значения — строки. Пустую строку Radix как значение не принимает, поэтому для пункта
 * «Все тренеры» используется, например, 'all'.
 */
export function Select({
  id,
  value,
  onValueChange,
  options,
  placeholder = 'Выберите',
  invalid,
  disabled,
  className,
  'aria-label': ariaLabel,
}: SelectProps) {
  return (
    // value ?? '': пустая строка для Radix значит «ничего не выбрано» — тогда виден placeholder.
    // С undefined список считался бы «неуправляемым» и ругался в консоли при первом выборе
    <RadixSelect.Root value={value ?? ''} onValueChange={onValueChange} disabled={disabled}>
      <RadixSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={cn(
          controlClass(invalid),
          'flex h-11 items-center justify-between gap-2 text-left data-placeholder:text-text-faint',
          className,
        )}
      >
        <span className="truncate">
          <RadixSelect.Value placeholder={placeholder} />
        </span>
        <RadixSelect.Icon>
          <ChevronDown aria-hidden className="size-4 text-text-muted" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      {/* Portal выносит список в конец <body>, чтобы его не обрезали родители с overflow */}
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) animate-pop-in overflow-hidden rounded-control border border-border-strong bg-surface-2"
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-[15px] outline-none select-none data-highlighted:bg-surface-3 data-[state=checked]:text-accent"
              >
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator>
                  <Check aria-hidden className="size-4" />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}
