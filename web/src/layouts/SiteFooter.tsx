import { Clock, MapPin, RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { CLUB, USE_MOCKS } from '@/lib/club'
import { resetDemoData } from '@/mocks/demo'
import { SITE_LINKS } from './SiteHeader'

/** Подвал публичной части (раздел 5.1): логотип, адрес, часы работы, ссылки */
export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-1">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-text-muted">
            Групповые тренировки в Самаре. Расписание, абонемент и запись — онлайн.
          </p>
        </div>

        <div className="flex flex-col gap-3 text-text-muted">
          <p className="flex items-center gap-2.5">
            <MapPin aria-hidden className="size-4 shrink-0 text-text-faint" />
            {CLUB.city}
          </p>
          <p className="flex items-center gap-2.5">
            <Clock aria-hidden className="size-4 shrink-0 text-text-faint" />
            {CLUB.hours}
          </p>
        </div>

        <nav aria-label="Ссылки в подвале" className="flex flex-col items-start gap-3">
          {[...SITE_LINKS, { to: '/login', label: 'Войти' }].map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="rounded-sm text-text-muted transition-colors hover:text-text"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5 text-sm text-text-faint">
          <p>
            © {new Date().getFullYear()} Фитнес-клуб «{CLUB.name}»
          </p>

          {/* Только в режиме моков (раздел 9): вернуть демо-данные к исходному состоянию */}
          {USE_MOCKS && (
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-text-muted transition-colors hover:text-text"
            >
              <RotateCcw aria-hidden className="size-4" />
              Сбросить демо-данные
            </button>
          )}
        </div>
      </div>
    </footer>
  )
}
