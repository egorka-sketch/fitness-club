import type { ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** что произойдёт после подтверждения */
  text?: ReactNode
  /** подпись кнопки подтверждения называет само действие: «Отменить занятие», а не «ОК» */
  confirmLabel: string
  cancelLabel?: string
  /** опасное действие (удаление, отмена) — красная кнопка */
  danger?: boolean
  /** идёт запрос */
  loading?: boolean
  onConfirm: () => void
}

/** Окно «Вы уверены?» перед действием, которое нельзя или трудно отменить */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  text,
  confirmLabel,
  cancelLabel = 'Назад',
  danger = false,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={text}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}
