import { cn } from '@/lib/cn'

/*
 * Линия пульса — фирменный мотив «Импульса» (раздел 4.1): кардиограмма в hero,
 * в разделителях секций и в индикаторе загрузки.
 *
 * Это обычный SVG-путь. Анимация прорисовки — приём со stroke-dashoffset: линия делается
 * одним длинным штрихом и «выдвигается» из-за своего начала. У пути задан pathLength={1},
 * поэтому длины штрихов меряются долями всей линии, от 0 до 1 (кадры анимации — в index.css).
 */

/** Ровная линия → зубец → ровная линия. Холст 600×120, базовая линия на высоте 70 */
const PATH = 'M0 70 H190 l12 -10 l10 10 h18 l10 14 l22 -64 l20 92 l14 -42 h20 q15 -22 30 0 H600'

interface PulseLineProps {
  /**
   * static — неподвижная линия (разделитель);
   * draw   — прорисовывается один раз, потом по ней раз в несколько секунд пробегает «удар» (hero);
   * loop   — удар бежит без остановки (индикатор загрузки).
   */
  mode?: 'static' | 'draw' | 'loop'
  /** цвет берётся из цвета текста (text-accent), ширина — из классов (w-full, w-40) */
  className?: string
}

export function PulseLine({ mode = 'static', className }: PulseLineProps) {
  const stroke = {
    d: PATH,
    pathLength: 1,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 3,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const

  return (
    <svg
      viewBox="0 0 600 120"
      aria-hidden // украшение: программы экранного доступа его пропускают
      className={cn('h-auto overflow-visible text-accent', className)}
    >
      {/* Основная линия. В режиме loop она приглушена, чтобы был виден бегущий удар */}
      <path
        {...stroke}
        strokeDasharray={1}
        className={cn(mode === 'draw' && 'animate-pulse-draw', mode === 'loop' && 'opacity-25')}
      />

      {/* «Удар»: короткий яркий отрезок (14 % длины) со свечением, который бежит по линии */}
      {mode !== 'static' && (
        <path
          {...stroke}
          strokeDasharray="0.14 1"
          strokeDashoffset={0.14}
          className={mode === 'draw' ? 'animate-pulse-beat opacity-0' : 'animate-pulse-loop'}
          style={{ filter: 'drop-shadow(0 0 6px var(--accent))' }}
        />
      )}
    </svg>
  )
}
