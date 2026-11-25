import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { getMe, login, logout, register } from './auth'
import { bookSession, cancelBooking } from './bookings'
import { listClassTypes } from './classTypes'
import { isApiError } from './client'
import { buyMembership, listMyBookings, listMyMemberships } from './me'
import { listSessions } from './sessions'
import { listTariffs } from './tariffs'
import { listTrainers } from './trainers'
import type { MyBookingsParams, SessionsParams, User } from './types'

/*
 * Хуки для данных с сервера (docs/frontend-plan.md, раздел 6.3).
 *
 * TanStack Query хранит ответы сервера в кэше по ключу. Ключ — массив: ['sessions', params].
 * Компоненты с одинаковым ключом получают одни и те же данные и не делают лишних запросов.
 * После изменения данных (запись на занятие, покупка абонемента) нужные ключи помечают
 * устаревшими — invalidateQueries — и списки на экране перезагружаются сами.
 */

/** Все ключи кэша в одном месте, чтобы не опечататься в строках */
export const keys = {
  me: ['me'] as const,
  classTypes: ['class-types'] as const,
  trainers: ['trainers'] as const,
  trainer: (id: number) => ['trainer', id] as const,
  tariffs: ['tariffs'] as const,
  sessions: (params: SessionsParams) => ['sessions', params] as const,
  session: (id: number) => ['session', id] as const,
  sessionBookings: (id: number) => ['session-bookings', id] as const,
  myBookings: (params: MyBookingsParams) => ['my-bookings', params.scope, params] as const,
  myMemberships: ['my-memberships'] as const,
}

/**
 * Текущий пользователь. Ответ 401 — не ошибка, а «гость»: тогда в data лежит null.
 * staleTime: Infinity — не перезапрашиваем сами: данные меняются только при входе,
 * выходе и правке профиля, и в эти моменты мы обновляем кэш вручную.
 */
export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: async (): Promise<User | null> => {
      try {
        return await getMe()
      } catch (error) {
        if (isApiError(error) && error.status === 401) return null
        throw error
      }
    },
    retry: false,
    staleTime: Infinity,
  })
}

// ---------- Вход, регистрация, выход (раздел 6.2) ----------
// useMutation — это запрос, который что-то меняет на сервере. Он не выполняется сам:
// компонент вызывает mutation.mutate(данные), а по mutation.isPending показывает загрузку.

/**
 * Вход. Сервер отвечает пользователем — кладём его в кэш под ключом ['me'], и всё
 * приложение сразу видит, что человек вошёл. Переходить в кабинет отдельно не нужно:
 * страница входа обёрнута в GuestOnly (app/guards.tsx), он сам уводит вошедшего в кабинет.
 */
export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: login,
    onSuccess: (user) => queryClient.setQueryData(keys.me, user),
  })
}

/** Регистрация: сервер создаёт клиента и сразу «входит» им, дальше всё как при входе */
export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: register,
    onSuccess: (user) => queryClient.setQueryData(keys.me, user),
  })
}

/** Выход: POST /auth/logout → на главную → забыть всё, что было загружено для пользователя */
export function useLogout() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      // Порядок важен. Сначала уходим на главную и только потом забываем пользователя:
      // иначе охранник маршрута RequireAuth заметил бы «гостя в кабинете» и увёл на /login.
      // flushSync просит роутер сменить страницу сразу, не откладывая.
      await navigate('/', { flushSync: true })
      queryClient.setQueryData(keys.me, null)
      // Сбрасываем остальной кэш. resetQueries, в отличие от clear(), ещё и перезапрашивает
      // данные, которые прямо сейчас на экране: расписание на главной придёт уже «для гостя».
      await queryClient.resetQueries({ predicate: (query) => query.queryKey[0] !== 'me' })
    },
  })
}

// ---------- Справочники: меняются редко, поэтому 5 минут считаем их свежими ----------

const REFERENCE_STALE_TIME = 5 * 60 * 1000

export function useClassTypes() {
  return useQuery({
    queryKey: keys.classTypes,
    queryFn: listClassTypes,
    staleTime: REFERENCE_STALE_TIME,
  })
}

export function useTrainers() {
  return useQuery({
    queryKey: keys.trainers,
    queryFn: listTrainers,
    staleTime: REFERENCE_STALE_TIME,
  })
}

export function useTariffs() {
  return useQuery({
    queryKey: keys.tariffs,
    queryFn: listTariffs,
    staleTime: REFERENCE_STALE_TIME,
  })
}

// ---------- Расписание ----------

export function useSessions(params: SessionsParams) {
  return useQuery({
    queryKey: keys.sessions(params),
    queryFn: () => listSessions(params),
  })
}

// ---------- Данные клиента: абонементы и записи ----------

export function useMyMemberships() {
  return useQuery({ queryKey: keys.myMemberships, queryFn: listMyMemberships })
}

export function useMyBookings(params: MyBookingsParams) {
  return useQuery({
    queryKey: keys.myBookings(params),
    queryFn: () => listMyBookings(params),
    // «Показать ещё» меняет limit, а значит и ключ. keepPreviousData оставляет на экране
    // прежний список, пока грузится удлинённый, — без мигания скелетонами
    placeholderData: keepPreviousData,
  })
}

/**
 * После записи и отмены устарело сразу несколько списков (таблица раздела 6.3):
 * число мест в расписании, мои записи и остаток посещений в абонементе.
 * invalidateQueries помечает их устаревшими — те, что сейчас на экране, перезапросятся сами.
 * Ключ ['sessions'] — это начало ключа: под него попадают расписания всех недель и фильтров.
 */
function invalidateAfterBooking(queryClient: QueryClient) {
  for (const key of ['sessions', 'session', 'my-bookings', 'my-memberships']) {
    void queryClient.invalidateQueries({ queryKey: [key] })
  }
}

/** Запись на занятие: POST /sessions/{id}/bookings */
export function useBookSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: bookSession,
    // onSettled — и при успехе, и при ошибке: после no_seats расписание тоже надо обновить
    onSettled: () => invalidateAfterBooking(queryClient),
  })
}

/** Отмена записи: POST /bookings/{id}/cancel */
export function useCancelBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelBooking,
    onSettled: () => invalidateAfterBooking(queryClient),
  })
}

/** Покупка абонемента: POST /me/memberships */
export function useBuyMembership() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: buyMembership,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.myMemberships }),
  })
}

// ---------- Профиль ----------

// ---------- Кабинет тренера: записавшиеся и отметка посещений ----------
