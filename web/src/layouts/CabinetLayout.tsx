import * as Dialog from '@radix-ui/react-dialog'
import { Globe, LogOut, Menu as MenuIcon, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '@/app/auth'
import { useLogout } from '@/api/queries'
import type { User } from '@/api/types'
import { Logo } from '@/components/brand/Logo'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/cn'
import { ROLE_LABEL } from '@/lib/roles'
import { CABINET_NAV, type NavItem } from './cabinetNav'
import { UserMenu } from './UserMenu'

/*
 * Каркас кабинетов всех трёх ролей (разделы 5.2–5.4 и 8).
 *
 * От 1024 px — боковое меню слева (248 px, у админа 272 px).
 * Меньше 1024 px — узкая шапка и:
 *   - у клиента нижняя панель из 5 вкладок (всё под большим пальцем);
 *   - у тренера и админа выдвижное меню по кнопке-бургеру.
 * Пункты меню берутся из cabinetNav.ts по роли вошедшего пользователя.
 */
export function CabinetLayout() {
  const { user } = useAuth()
  // Кабинет стоит внутри RequireAuth, так что пользователь здесь есть всегда.
  // Проверка нужна TypeScript: по типам user может быть null.
  if (!user) return null

  const items = CABINET_NAV[user.role]
  const isClient = user.role === 'client'
  const isAdmin = user.role === 'admin'

  return (
    <div className={cn('min-h-dvh', isAdmin ? 'lg:pl-68' : 'lg:pl-62')}>
      {/* --- Десктоп: боковое меню, закреплено слева на всю высоту --- */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-border bg-surface-1 lg:block',
          isAdmin ? 'w-68' : 'w-62',
        )}
      >
        <Sidebar user={user} items={items} />
      </aside>

      {/* --- Телефон и планшет: шапка --- */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-bg/85 px-4 backdrop-blur-md lg:hidden">
        <Link to="/" aria-label="Импульс — на главную" className="rounded-control">
          <Logo />
        </Link>
        {isClient ? (
          <UserMenu user={user} links={[{ to: '/', label: 'На сайт', icon: Globe }]} />
        ) : (
          <MobileDrawer user={user} items={items} />
        )}
      </header>

      {/* Содержимое страницы. У клиента на телефоне снизу запас под панель вкладок */}
      <main
        className={cn(
          'mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10',
          isClient && 'pb-28 lg:pb-10',
        )}
      >
        <Outlet />
      </main>

      {/* --- Телефон, кабинет клиента: нижняя панель вкладок --- */}
      {isClient && <BottomTabs items={items} />}
    </div>
  )
}

/** Содержимое бокового меню: логотип, пункты, внизу — кто вошёл и «Выйти» */
function Sidebar({
  user,
  items,
  onNavigate,
}: {
  user: User
  items: NavItem[]
  /** вызывается при клике по пункту: выдвижное меню на телефоне так закрывается */
  onNavigate?: () => void
}) {
  const logout = useLogout()

  return (
    <div className="flex h-full flex-col p-4">
      <Link
        to="/"
        onClick={onNavigate}
        aria-label="Импульс — на главную"
        className="mb-8 w-fit rounded-control px-2 pt-2"
      >
        <Logo />
      </Link>

      <nav aria-label="Разделы кабинета" className="flex flex-1 flex-col gap-1">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center gap-3 rounded-control px-3 text-[15px] font-medium transition-colors',
                isActive
                  ? 'bg-surface-3 text-text [&_svg]:text-accent'
                  : 'text-text-muted hover:bg-surface-2 hover:text-text',
              )
            }
          >
            <Icon aria-hidden className="size-5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border pt-4">
        <div className="flex items-center gap-3 px-2">
          <Avatar name={user.name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-text-muted">{ROLE_LABEL[user.role]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="mt-3 flex h-11 w-full items-center gap-3 rounded-control px-3 text-[15px] font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
        >
          <LogOut aria-hidden className="size-5" />
          Выйти
        </button>
      </div>
    </div>
  )
}

/** Выдвижное меню тренера и админа на телефоне: то же боковое меню, но в Radix Dialog */
function MobileDrawer({ user, items }: { user: User; items: NavItem[] }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Открыть меню"
        className="-mr-2 grid size-11 place-items-center rounded-control hover:bg-surface-2"
      >
        <MenuIcon aria-hidden className="size-6" />
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border bg-surface-1 data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in">
          <Dialog.Title className="sr-only">Меню кабинета</Dialog.Title>
          <Sidebar user={user} items={items} onNavigate={() => setOpen(false)} />
          <Dialog.Close
            aria-label="Закрыть меню"
            className="absolute top-4 right-3 grid size-11 place-items-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <X aria-hidden className="size-5" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Нижняя панель вкладок клиента на телефоне: 5 пунктов, каждый не ниже 44 px */
function BottomTabs({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Разделы кабинета"
      // env(safe-area-inset-bottom) — отступ под «полоску» жестов на айфонах без кнопки
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface-1/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
              isActive ? 'text-accent' : 'text-text-muted',
            )
          }
        >
          <Icon aria-hidden className="size-6" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
