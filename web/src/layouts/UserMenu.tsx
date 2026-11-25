import { LogOut, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useLogout } from '@/api/queries'
import type { User } from '@/api/types'
import { Avatar } from '@/components/ui/Avatar'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'
import { ROLE_LABEL } from '@/lib/roles'

export interface UserMenuLink {
  to: string
  label: string
  icon: LucideIcon
}

interface UserMenuProps {
  user: User
  /** пункты-ссылки над «Выйти»: в шапке сайта — «Кабинет», в кабинете — «На сайт» */
  links: UserMenuLink[]
}

/** Аватар с выпадающим меню: кто вошёл, переходы и «Выйти» */
export function UserMenu({ user, links }: UserMenuProps) {
  const navigate = useNavigate()
  const logout = useLogout()

  return (
    <Menu>
      <MenuTrigger
        aria-label={`Меню пользователя: ${user.name}`}
        className="rounded-full transition-opacity hover:opacity-85"
      >
        <Avatar name={user.name} />
      </MenuTrigger>

      <MenuContent>
        <div className="px-3 py-2">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="text-sm text-text-muted">{ROLE_LABEL[user.role]}</p>
        </div>
        <MenuSeparator />
        {links.map(({ to, label, icon: Icon }) => (
          <MenuItem key={to} onSelect={() => void navigate(to)}>
            <Icon aria-hidden />
            {label}
          </MenuItem>
        ))}
        <MenuItem onSelect={() => logout.mutate()}>
          <LogOut aria-hidden />
          Выйти
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
