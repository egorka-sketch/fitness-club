import * as RadixTabs from '@radix-ui/react-tabs'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/*
 * Вкладки на Radix Tabs: переключение стрелками и правильные роли для экранного доступа
 * работают из коробки.
 *
 *   <Tabs value={scope} onValueChange={setScope}>
 *     <TabsList>
 *       <TabsTab value="upcoming">Предстоящие</TabsTab>
 *       <TabsTab value="past">Прошедшие</TabsTab>
 *     </TabsList>
 *     <TabsPanel value="upcoming">…</TabsPanel>
 *     <TabsPanel value="past">…</TabsPanel>
 *   </Tabs>
 */

export const Tabs = RadixTabs.Root

export function TabsList({ className, ...rest }: ComponentProps<typeof RadixTabs.List>) {
  return (
    <RadixTabs.List
      className={cn(
        'inline-flex gap-1 rounded-full border border-border bg-surface-1 p-1',
        className,
      )}
      {...rest}
    />
  )
}

export function TabsTab({ className, ...rest }: ComponentProps<typeof RadixTabs.Trigger>) {
  return (
    <RadixTabs.Trigger
      className={cn(
        'h-9 rounded-full px-4 text-sm font-semibold text-text-muted transition-colors duration-150 hover:text-text',
        // Radix сам ставит data-state="active" выбранной вкладке
        'data-[state=active]:bg-accent data-[state=active]:text-on-accent',
        className,
      )}
      {...rest}
    />
  )
}

export function TabsPanel({ className, ...rest }: ComponentProps<typeof RadixTabs.Content>) {
  return <RadixTabs.Content className={cn('mt-5', className)} {...rest} />
}
