import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useCreateSession } from '@/api/adminQueries'
import { useClassTypes, useTrainers } from '@/api/queries'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { CLUB } from '@/lib/club'
import { addMinutes, clubDateTime, formatTime, todayKey } from '@/lib/dates'
import { describeError, fieldErrorOf } from '@/lib/errors'

interface SessionFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Окно создания занятия: POST /sessions.
 * Сама форма — отдельный компонент ниже: он создаётся заново при каждом открытии окна,
 * поэтому поля всегда начинают с актуальных значений.
 */
export function SessionFormModal({ open, onOpenChange }: SessionFormModalProps) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Новое занятие" size="lg">
      <SessionForm onDone={() => onOpenChange(false)} />
    </Modal>
  )
}

function SessionForm({ onDone }: { onDone: () => void }) {
  const classTypes = useClassTypes()
  const trainers = useTrainers()
  const save = useCreateSession()

  // Значения полей — строки: так их отдают и <input>, и Select
  const [classTypeId, setClassTypeId] = useState('')
  const [trainerId, setTrainerId] = useState('')
  const [date, setDate] = useState(todayKey())
  const [time, setTime] = useState('19:00')
  const [room, setRoom] = useState('')
  const [capacity, setCapacity] = useState(String(15))
  const [errors, setErrors] = useState<Record<string, string>>({})

  /** Оборачивает setState: выбор нового значения заодно убирает старые ошибки под полями */
  const clearing = (set: (value: string) => void) => (value: string) => {
    set(value)
    setErrors({})
  }

  // Время окончания сервер считает сам: начало + длительность вида занятий. Показываем заранее
  const duration = classTypes.data?.items.find((t) => String(t.id) === classTypeId)?.duration_min
  const startsAt = date && time ? clubDateTime(date, time) : null
  const endsAt = startsAt && duration ? formatTime(addMinutes(startsAt, duration)) : null

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const seats = Number(capacity)
    const found: Record<string, string> = {}
    if (!classTypeId) found.class_type_id = 'Выберите вид занятий'
    if (!trainerId) found.trainer_id = 'Выберите тренера'
    if (!startsAt) found.starts_at = 'Укажите дату и время'
    if (!room) found.room = 'Выберите зал'
    if (!Number.isInteger(seats) || seats < 1 || seats > 100) found.capacity = 'От 1 до 100 мест'
    setErrors(found)
    if (Object.keys(found).length > 0 || !startsAt) return

    save.mutate(
      {
        class_type_id: Number(classTypeId),
        trainer_id: Number(trainerId),
        starts_at: startsAt,
        room,
        capacity: seats,
      },
      {
        onSuccess: () => {
          toast.success('Занятие добавлено')
          onDone()
        },
        onError: (error) => {
          // trainer_busy → поле «Тренер», room_busy → «Зал», capacity_below_booked → «Мест»
          const fieldError = fieldErrorOf(error)
          if (fieldError) setErrors(fieldError)
          else toast.error(describeError(error).text)
        },
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Вид занятий" htmlFor="s-type" error={errors.class_type_id}>
        <Select
          id="s-type"
          value={classTypeId || undefined}
          onValueChange={clearing(setClassTypeId)}
          invalid={Boolean(errors.class_type_id)}
          options={
            classTypes.data?.items.map((t) => ({ value: String(t.id), label: t.name })) ?? []
          }
        />
      </Field>
      <Field label="Тренер" htmlFor="s-trainer" error={errors.trainer_id}>
        <Select
          id="s-trainer"
          value={trainerId || undefined}
          onValueChange={clearing(setTrainerId)}
          invalid={Boolean(errors.trainer_id)}
          options={trainers.data?.items.map((t) => ({ value: String(t.id), label: t.name })) ?? []}
        />
      </Field>
      <Field label="Дата" htmlFor="s-date" error={errors.starts_at}>
        <Input
          id="s-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          invalid={Boolean(errors.starts_at)}
        />
      </Field>
      <Field
        label="Начало"
        htmlFor="s-time"
        hint={endsAt ? `Закончится в ${endsAt}` : 'Окончание посчитается по виду занятий'}
      >
        <Input id="s-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </Field>
      <Field label="Зал" htmlFor="s-room" error={errors.room}>
        <Select
          id="s-room"
          value={room || undefined}
          onValueChange={clearing(setRoom)}
          invalid={Boolean(errors.room)}
          options={CLUB.rooms.map((name) => ({ value: name, label: name }))}
        />
      </Field>
      <Field label="Мест" htmlFor="s-capacity" error={errors.capacity}>
        <Input
          id="s-capacity"
          type="number"
          inputMode="numeric"
          min={1}
          max={100}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          invalid={Boolean(errors.capacity)}
        />
      </Field>
      <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>
          Назад
        </Button>
        <Button type="submit" loading={save.isPending}>
          {'Добавить занятие'}
        </Button>
      </div>
    </form>
  )
}
