import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useMe } from '@/api/queries'
import type { User } from '@/api/types'

/*
 * Кто сейчас вошёл (docs/frontend-plan.md, раздел 6.2).
 *
 * Сам пользователь загружается запросом GET /api/auth/me (хук useMe) и лежит в кэше
 * TanStack Query. AuthProvider раздаёт его всему приложению через React-контекст:
 * контекст — это способ передать значение любым вложенным компонентам, не протаскивая
 * его через пропсы. Любой компонент получает пользователя одной строкой:
 *
 *   const { user } = useAuth()
 */

interface AuthState {
  /** вошедший пользователь; null — гость */
  user: User | null
  /** первый запрос /auth/me ещё не завершился: пока неизвестно, гость это или нет */
  isLoading: boolean
  /** запрос /auth/me не удался (например, нет связи); 401 ошибкой не считается */
  error: unknown
  /** повторить запрос /auth/me */
  retry: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, error, refetch } = useMe()

  // useMemo: объект создаётся заново, только когда что-то из перечисленного изменилось.
  // Без него все компоненты с useAuth() перерисовывались бы при каждой перерисовке провайдера.
  const value = useMemo<AuthState>(
    () => ({
      user: data ?? null,
      isLoading: isPending,
      error,
      retry: () => void refetch(),
    }),
    [data, isPending, error, refetch],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext)
  if (!state) throw new Error('useAuth() можно вызывать только внутри <AuthProvider>')
  return state
}
