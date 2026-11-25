import { PulseLine } from '@/components/brand/PulseLine'

/**
 * Загрузка на весь экран с бегущей линией пульса. Показывается, пока приложение выясняет,
 * вошёл ли пользователь (раздел 6.2), — обычно меньше полсекунды.
 */
export function PageLoader() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-bg px-6">
      <PulseLine mode="loop" className="w-64 max-w-full" />
      <span className="sr-only">Загрузка…</span>
    </div>
  )
}
