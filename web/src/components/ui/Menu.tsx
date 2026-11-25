import * as Dropdown from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/*
 * Выпадающее меню на Radix Dropdown Menu (например, меню под аватаром в шапке):
 * открывается по клику и с клавиатуры, стрелки ходят по пунктам, Esc закрывает.
 *
 *   <Menu>
 *     <MenuTrigger asChild><button>…</button></MenuTrigger>
 *     <MenuContent>
 *       <MenuItem onSelect={…}>Выйти</MenuItem>
 *     </MenuContent>
 *   </Menu>
 */

export const Menu = Dropdown.Root
export const MenuTrigger = Dropdown.Trigger

export function MenuContent({ className, ...rest }: ComponentProps<typeof Dropdown.Content>) {
  return (
    <Dropdown.Portal>
      <Dropdown.Content
        align="end"
        sideOffset={8}
        className={cn(
          'z-50 min-w-52 animate-pop-in rounded-control border border-border-strong bg-surface-2 p-1',
          className,
        )}
        {...rest}
      />
    </Dropdown.Portal>
  )
}

export function MenuItem({ className, ...rest }: ComponentProps<typeof Dropdown.Item>) {
  return (
    <Dropdown.Item
      className={cn(
        'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-3 text-[15px] outline-none select-none data-highlighted:bg-surface-3 [&_svg]:size-4 [&_svg]:text-text-muted',
        className,
      )}
      {...rest}
    />
  )
}

export function MenuSeparator() {
  return <Dropdown.Separator className="my-1 h-px bg-border" />
}
