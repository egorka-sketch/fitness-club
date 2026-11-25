import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useCancelSession } from '@/api/adminQueries'
import type { Session } from '@/api/types'
import { ScheduleView } from '@/components/domain/ScheduleView'
import { SessionFormModal } from '@/components/domain/SessionFormModal'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { dateKeyOf, formatDayLabel, formatTime } from '@/lib/dates'
import { toastError } from '@/lib/errors'

/**
 * Кабинет администратора: та же недельная сетка, что видят клиенты, плюс два действия —
 * «Добавить занятие» (POST /sessions) и «Отменить занятие» (POST /sessions/{id}/cancel).
 */
export function AdminSchedule() {
  const [creating, setCreating] = useState(false)
  // занятие, для которого открыто подтверждение отмены
  const [cancelling, setCancelling] = useState<Session | null>(null)
  const cancelSession = useCancelSession()

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="heading-1">Расписание</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus aria-hidden className="size-4" />
          Добавить занятие
        </Button>
      </div>
      <ScheduleView onCancelSession={setCancelling} />
      <SessionFormModal open={creating} onOpenChange={setCreating} />
      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => !open && setCancelling(null)}
        title="Отменить занятие?"
        text={
          cancelling &&
          `${cancelling.class_type.name}, ${formatDayLabel(dateKeyOf(cancelling.starts_at))}, ${formatTime(cancelling.starts_at)}. Записи клиентов отменятся, посещения вернутся в абонементы.`
        }
        confirmLabel="Отменить занятие"
        cancelLabel="Оставить"
        danger
        loading={cancelSession.isPending}
        onConfirm={() => {
          if (!cancelling) return
          cancelSession.mutate(cancelling.id, {
            onSuccess: () => {
              toast.success('Занятие отменено')
              setCancelling(null)
            },
            onError: toastError,
          })
        }}
      />
    </>
  )
}
