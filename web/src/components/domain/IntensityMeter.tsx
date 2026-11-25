import { Zap } from 'lucide-react'
import type { Intensity } from '@/api/types'
import { INTENSITY_LABEL, INTENSITY_LEVEL } from '@/lib/classColors'
import { cn } from '@/lib/cn'

interface IntensityMeterProps {
  intensity: Intensity
  /** показать рядом текст «Высокая интенсивность» */
  withLabel?: boolean
  className?: string
}

/** Интенсивность занятия: от одной до трёх молний (раздел 4.6) */
export function IntensityMeter({ intensity, withLabel = false, className }: IntensityMeterProps) {
  const level = INTENSITY_LEVEL[intensity]
  return (
    // title и aria-label: смысл молний понятен и при наведении, и программе экранного доступа
    <span
      title={INTENSITY_LABEL[intensity]}
      aria-label={INTENSITY_LABEL[intensity]}
      role="img"
      className={cn('inline-flex items-center gap-1.5 text-sm text-text-muted', className)}
    >
      <span className="inline-flex">
        {[1, 2, 3].map((step) => (
          <Zap
            key={step}
            aria-hidden
            className={cn(
              'size-3.5',
              step <= level ? 'fill-current text-text' : 'text-border-strong',
            )}
          />
        ))}
      </span>
      {withLabel && INTENSITY_LABEL[intensity]}
    </span>
  )
}
