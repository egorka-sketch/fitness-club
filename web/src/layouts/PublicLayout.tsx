import { Outlet } from 'react-router'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/**
 * Каркас публичных страниц (раздел 5.1): шапка, содержимое, подвал.
 * <Outlet /> — место, куда роутер подставляет страницу текущего адреса.
 */
export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Ссылка для клавиатуры: первым нажатием Tab можно перепрыгнуть шапку. Видна только в фокусе */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-on-accent"
      >
        К содержимому
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
