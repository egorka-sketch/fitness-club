import { Clock } from 'lucide-react'
import { Link } from 'react-router'
import type { ClassType } from '@/api/types'
import { classColor } from '@/lib/classColors'
import { countOf, WORDS } from '@/lib/format'
import { IntensityMeter } from './IntensityMeter'

/** Карточка направления на лендинге (раздел 5.1): клик ведёт в расписание с фильтром по этому виду */
export function ClassTypeCard({ classType }: { classType: ClassType }) {
  return (
    <Link
      to={`/schedule?class_type_id=${classType.id}`}
      style={{ borderLeftColor: classColor(classType.color) }}
      className="group flex flex-col rounded-card border border-l-4 border-border bg-surface-1 p-5 transition-colors duration-150 hover:bg-surface-2"
    >
      <h3 className="heading-3">{classType.name}</h3>
      {/* line-clamp-2: не больше двух строк описания, остальное обрезается многоточием */}
      <p className="mt-2 line-clamp-2 text-text-muted">{classType.description}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 text-sm text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Clock aria-hidden className="size-3.5 text-text-faint" />
          {countOf(classType.duration_min, WORDS.minute)}
        </span>
        <IntensityMeter intensity={classType.intensity} withLabel />
      </div>
    </Link>
  )
}
