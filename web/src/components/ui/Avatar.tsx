import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const SIZES: Record<AvatarSize, string> = {
  xs: 'size-6 text-[10px]', // 24 px — в карточке занятия
  sm: 'size-8 text-xs', // 32 px — в списках и шапке
  md: 'size-10 text-sm', // 40 px
  lg: 'size-14 text-lg', // 56 px
  xl: 'size-24 text-3xl', // 96 px — профиль тренера
}

interface AvatarProps {
  name: string
  /** photo_url из API; null — рисуем инициалы на градиенте */
  photoUrl?: string | null
  size?: AvatarSize
  className?: string
}

export function Avatar({ name, photoUrl, size = 'md', className }: AvatarProps) {
  const shape = cn('shrink-0 rounded-full', SIZES[size], className)

  if (photoUrl) {
    // alt пустой: рядом с аватаром всегда написано имя, читать его дважды не нужно
    return <img src={photoUrl} alt="" className={cn(shape, 'object-cover')} />
  }
  return (
    <span
      aria-hidden
      className={cn(
        shape,
        'grid place-items-center bg-avatar font-display font-semibold text-text',
      )}
    >
      {initials(name)}
    </span>
  )
}
