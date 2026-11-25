import * as Dialog from '@radix-ui/react-dialog'
import { LayoutDashboard, LogOut, Menu as MenuIcon, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router'
import { useAuth } from '@/app/auth'
import { useLogout } from '@/api/queries'
import { Logo } from '@/components/brand/Logo'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { HOME_BY_ROLE } from '@/lib/roles'
import { UserMenu } from './UserMenu'

/** Ссылки публичной части — одни и те же в шапке, мобильном меню и подвале */
export const SITE_LINKS = [
  { to: '/schedule', label: 'Расписание' },
  { to: '/trainers', label: 'Тренеры' },
  { to: '/pricing', label: 'Тарифы' },
]

/** Шапка публичной части (раздел 5.1): логотип, ссылки, вход или меню пользователя */
export function SiteHeader() {
  const { user, isLoading } = useAuth()

  return (
    // sticky — шапка прилипает к верху при прокрутке; полупрозрачный фон с размытием
    <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center gap-8">
        <Link to="/" aria-label="Импульс — на главную" className="rounded-control">
          <Logo />
        </Link>

        {/* Ссылки в ряд — только на десктопе (от 1024 px), на телефоне они в меню-бургере */}
        <nav aria-label="Разделы сайта" className="hidden items-center gap-1 lg:flex">
          {SITE_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              // NavLink сам сообщает, совпадает ли его адрес с текущим (isActive)
              className={({ isActive }) =>
                cn(
                  'rounded-control px-3 py-2 text-[15px] font-medium transition-colors',
                  isActive ? 'text-accent' : 'text-text-muted hover:text-text',
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {isLoading ? (
            // Пока неизвестно, вошёл ли человек, держим место, чтобы шапка не «прыгала»
            <Skeleton className="h-9 w-28" />
          ) : user ? (
            <UserMenu
              user={user}
              links={[{ to: HOME_BY_ROLE[user.role], label: 'Кабинет', icon: LayoutDashboard }]}
            />
          ) : (
            <>
              {/* max-sm:hidden — скрыть на экранах уже 640 px: там «Войти» есть в меню-бургере */}
              <ButtonLink to="/login" variant="ghost" size="sm" className="max-sm:hidden">
                Войти
              </ButtonLink>
              <ButtonLink to="/schedule" size="sm">
                Записаться
              </ButtonLink>
            </>
          )}
          <MobileMenu />
        </div>
      </div>
    </header>
  )
}

/** Меню-бургер на весь экран для телефона и планшета (меньше 1024 px) */
function MobileMenu() {
  const [open, setOpen] = useState(false)
  const { user } = useAuth()
  const logout = useLogout()
  const close = () => setOpen(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Открыть меню"
        className="grid size-11 place-items-center rounded-control text-text hover:bg-surface-2 lg:hidden"
      >
        <MenuIcon aria-hidden className="size-6" />
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col bg-bg data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in">
          {/* Заголовок нужен программам экранного доступа, на экране он скрыт */}
          <Dialog.Title className="sr-only">Меню</Dialog.Title>

          <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-border">
            <Link to="/" onClick={close} aria-label="Импульс — на главную">
              <Logo />
            </Link>
            <Dialog.Close
              aria-label="Закрыть меню"
              className="grid size-11 place-items-center rounded-control hover:bg-surface-2"
            >
              <X aria-hidden className="size-6" />
            </Dialog.Close>
          </div>

          <nav aria-label="Разделы сайта" className="container-page flex flex-1 flex-col py-6">
            {SITE_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={close}
                className={({ isActive }) =>
                  cn(
                    'border-b border-border py-5 heading-2',
                    isActive ? 'text-accent' : 'text-text',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Главные кнопки внизу экрана — в зоне большого пальца */}
          <div className="container-page flex shrink-0 flex-col gap-3 pb-8">
            {user ? (
              <>
                <ButtonLink to={HOME_BY_ROLE[user.role]} size="lg" onClick={close}>
                  Кабинет
                </ButtonLink>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    close()
                    logout.mutate()
                  }}
                >
                  <LogOut aria-hidden className="size-5" />
                  Выйти
                </Button>
              </>
            ) : (
              <>
                <ButtonLink to="/schedule" size="lg" onClick={close}>
                  Записаться на занятие
                </ButtonLink>
                <ButtonLink to="/login" variant="secondary" size="lg" onClick={close}>
                  Войти
                </ButtonLink>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
