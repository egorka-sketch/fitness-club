import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import type { Role } from '@/api/types'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageLoader } from '@/components/ui/PageLoader'
import { HOME_BY_ROLE, safeNextPath } from '@/lib/roles'
import { useAuth } from './auth'

/*
 * «Охранники» маршрутов (docs/frontend-plan.md, раздел 6.2).
 *
 * Каждый охранник — компонент-обёртка в дереве маршрутов (app/router.tsx). Он смотрит,
 * кто вошёл, и либо показывает вложенные страницы через <Outlet />, либо перенаправляет
 * через <Navigate />. Это защита удобства, а не безопасности: настоящие проверки прав
 * делает сервер (api.md, раздел 4), фронт лишь не показывает человеку чужие экраны.
 */

/** Только для вошедших. Гость уходит на вход, а после входа возвращается туда, куда шёл */
export function RequireAuth() {
  const { user, isLoading, error, retry } = useAuth()
  const location = useLocation()

  if (isLoading) return <PageLoader />

  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <ErrorState error={error} onRetry={retry} className="w-full max-w-md" />
      </div>
    )
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    // replace: страница-«отказ» не остаётся в истории, кнопка «Назад» не возвращает на неё
    return <Navigate to={`/login?next=${next}`} replace />
  }

  return <Outlet />
}

/** Только для указанных ролей. Стоит внутри RequireAuth, поэтому пользователь здесь уже есть */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth()
  if (!user) return null

  // Чужой кабинет: отправляем человека в его собственный
  if (!roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role]} replace />

  return <Outlet />
}

/**
 * Только для гостей: страницы входа и регистрации. Вошедшему они не нужны — он уходит
 * по адресу из ?next= или в свой кабинет. На этом же держится переход после входа:
 * как только в кэше появляется пользователь, охранник сам уводит со страницы входа.
 */
export function GuestOnly() {
  const { user, isLoading } = useAuth()
  const [searchParams] = useSearchParams()

  if (isLoading) return <PageLoader />

  if (user) {
    const next = safeNextPath(searchParams.get('next'))
    return <Navigate to={next ?? HOME_BY_ROLE[user.role]} replace />
  }

  return <Outlet />
}
