import { useMemo, type CSSProperties } from 'react'

/** Псевдослучайное число от 0 до 1 по номеру частицы: одинаковое при каждой отрисовке */
function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Конфетти из лаймовых частиц после покупки абонемента (раздел 5.2). Без библиотек:
 * 28 маленьких <span>, каждому через CSS-переменные заданы свои направление, дальность
 * и поворот, а летят они одной анимацией confetti из index.css. Длится 1 секунду.
 * При «уменьшить движение» в системе анимации отключены глобально — частицы не видны.
 */
export function Confetti() {
  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const angle = noise(i + 1) * Math.PI * 2
        const distance = 90 + noise(i + 51) * 170
        return {
          id: i,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance - 60, // немного вверх: «салют», а не «взрыв»
          rotate: noise(i + 101) * 540 - 270,
          size: 6 + noise(i + 151) * 6,
          delay: noise(i + 201) * 120,
        }
      }),
    [],
  )

  return (
    // fixed + pointer-events-none: слой поверх страницы, который не мешает кликам
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] grid place-items-center">
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute animate-confetti rounded-[2px] bg-accent"
          style={
            {
              width: p.size,
              height: p.size * 0.6,
              animationDelay: `${p.delay}ms`,
              '--confetti-x': `${p.x}px`,
              '--confetti-y': `${p.y}px`,
              '--confetti-rotate': `${p.rotate}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
