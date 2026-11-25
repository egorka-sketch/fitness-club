import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Крутящийся индикатор загрузки. Размер и цвет задаются классами: size-5, text-accent */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden className={cn('size-5 animate-spin', className)} />
}
