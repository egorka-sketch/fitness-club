import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface FieldProps {
  /** подпись над полем */
  label: string
  /** id поля внутри: по нему подпись связана с полем (клик по подписи ставит курсор в поле) */
  htmlFor: string
  /** текст ошибки под полем; если он есть, подсказка не показывается */
  error?: string
  /** подсказка под полем */
  hint?: string
  children: ReactNode
  className?: string
}

/**
 * Обёртка поля формы: подпись, само поле и ошибка или подсказка под ним.
 *
 *   <Field label="Email" htmlFor="email" error={errors.email}>
 *     <Input id="email" type="email" invalid={Boolean(errors.email)} />
 *   </Field>
 */
export function Field({ label, htmlFor, error, hint, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-text-muted">
        {label}
      </label>
      {children}
      {/* role="alert": программа экранного доступа прочитает ошибку сразу, как она появится */}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-text-faint">{hint}</p>
      ) : null}
    </div>
  )
}
