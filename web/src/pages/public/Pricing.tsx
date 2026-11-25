import { CalendarClock, RotateCcw, Ticket, type LucideIcon } from 'lucide-react'
import { TariffList } from '@/components/domain/TariffList'
import { Card } from '@/components/ui/Card'
import { CLUB } from '@/lib/club'

/** Правила клуба — те же, что сервер проверяет при записи и отмене (api.md, раздел 3) */
const RULES: Array<{ icon: LucideIcon; title: string; text: string }> = [
  {
    icon: Ticket,
    title: 'Запись списывает посещение',
    text: 'Для записи нужен абонемент, действующий на дату занятия. Каждая запись списывает одно посещение; у безлимитного абонемента посещения не считаются.',
  },
  {
    icon: RotateCcw,
    title: `Отмена — не позже чем за ${CLUB.cancelHours} часа`,
    text: 'Если отменить запись вовремя, посещение вернётся в абонемент. Позже отменить нельзя, и посещение сгорает.',
  },
  {
    icon: CalendarClock,
    title: 'Абонемент действует со дня покупки',
    text: 'Срок считается в днях, включая день оформления. Новый абонемент можно оформить, когда закончится срок или посещения текущего.',
  },
]

/** Тарифы и правила клуба (раздел 5.1): GET /api/tariffs */
export function Pricing() {
  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="heading-1">Тарифы</h1>
      <p className="mt-3 mb-8 max-w-2xl text-text-muted">Цена указана за весь срок абонемента.</p>
      <TariffList />

      <h2 className="mt-16 mb-6 heading-2 lg:mt-24">Правила клуба</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        {RULES.map(({ icon: Icon, title, text }) => (
          <Card key={title} className="p-6">
            <Icon aria-hidden className="size-6 text-accent" />
            <h3 className="mt-4 text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-text-muted">{text}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
