import type { ClassColor, Intensity } from '@/api/types'

/*
 * API хранит у вида занятий только ключ цвета ('lime', 'cyan'…), сами цвета задаёт
 * дизайн-система: переменные --class-* в styles/index.css.
 * По правилам раздела 4.2 этим цветом рисуют только полосу слева на карточке,
 * точку в чипе фильтра и столбцы на графиках — большие площади им не заливают.
 */
export function classColor(color: ClassColor): string {
  return `var(--class-${color})`
}

export const INTENSITY_LABEL: Record<Intensity, string> = {
  low: 'Низкая интенсивность',
  medium: 'Средняя интенсивность',
  high: 'Высокая интенсивность',
}

/** Сколько «молний» из трёх закрашено */
export const INTENSITY_LEVEL: Record<Intensity, 1 | 2 | 3> = {
  low: 1,
  medium: 2,
  high: 3,
}
