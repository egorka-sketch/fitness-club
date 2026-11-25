import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ModalProps {
  /** открыто ли окно — состоянием управляет страница */
  open: boolean
  /** вызывается, когда окно хотят закрыть: крестик, Esc, клик по затемнению */
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  /** содержимое окна, например форма */
  children?: ReactNode
  /** кнопки внизу */
  footer?: ReactNode
  /** md — обычное окно, lg — пошире, для форм в две колонки */
  size?: 'md' | 'lg'
}

/*
 * Модальное окно на Radix Dialog (раздел 4.7): пока окно открыто, фокус с клавиатуры не
 * выходит за его пределы, Esc закрывает, после закрытия фокус возвращается на кнопку,
 * которая окно открыла. Мы задаём только внешний вид и анимацию.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Затемнение на весь экран. Оно же ставит окно на место: на десктопе по центру,
            на телефоне прижимает к низу — получается «шторка» под большим пальцем */}
        <Dialog.Overlay className="fixed inset-0 z-50 grid place-items-end overflow-y-auto bg-black/70 data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in sm:place-items-center sm:p-4">
          <Dialog.Content
            className={cn(
              'relative w-full rounded-panel border border-border bg-surface-1 p-6 data-[state=closed]:animate-modal-out data-[state=open]:animate-modal-in max-sm:rounded-b-none',
              size === 'md' ? 'max-w-md' : 'max-w-2xl',
            )}
          >
            <Dialog.Title className="pr-10 heading-3">{title}</Dialog.Title>
            {description && (
              <Dialog.Description className="mt-2 text-text-muted">
                {description}
              </Dialog.Description>
            )}
            {children && <div className="mt-5">{children}</div>}
            {/* На телефоне кнопки стоят столбиком, главная — сверху; на десктопе — в ряд справа */}
            {footer && (
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {footer}
              </div>
            )}
            <Dialog.Close
              aria-label="Закрыть"
              className="absolute top-4 right-4 grid size-9 place-items-center rounded-control text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
