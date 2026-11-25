import { ButtonLink } from '@/components/ui/Button'

/** Страница 404 (раздел 5.1): линия пульса, которая «обрывается» */
export function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-16 text-center lg:py-24">
      {/* Тот же рисунок, что в PulseLine, но после зубца линия не продолжается:
          дальше идёт только бледный пунктир — «сигнал потерян» */}
      <svg viewBox="0 0 600 120" aria-hidden className="h-auto w-full max-w-xl overflow-visible">
        <path
          d="M0 70 H190 l12 -10 l10 10 h18 l10 14 l22 -64 l20 92 l14 -42 h20"
          pathLength={1}
          strokeDasharray={1}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-pulse-draw"
        />
        <path
          d="M340 70 H600"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="2 14"
        />
      </svg>

      <p className="mt-8 numeric text-7xl font-extrabold text-text-faint">404</p>
      <h1 className="mt-4 heading-2">Пульс потерян</h1>
      <p className="mt-3 max-w-md text-text-muted">
        Такой страницы нет: возможно, ссылка устарела или в адресе опечатка.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/">На главную</ButtonLink>
        <ButtonLink to="/schedule" variant="secondary">
          Расписание
        </ButtonLink>
      </div>
    </div>
  )
}
