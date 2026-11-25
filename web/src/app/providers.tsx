import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { Toaster } from 'sonner'
import { isApiError } from '@/api/client'
import { AuthProvider } from './auth'

/*
 * «Провайдеры» — компоненты-обёртки, которые один раз на всё приложение настраивают
 * общие вещи: кэш запросов, текущего пользователя, всплывающие уведомления.
 */

/** Кэш ответов сервера. Один на всё приложение */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 30 секунд ответ считается свежим: при переходах между страницами нет лишних запросов
      staleTime: 30_000,
      // Повторяем запрос один раз и только при сбое сети или сервера (5xx).
      // Ошибки 4xx — осмысленный ответ («не найдено», «нет прав»): повтор ничего не изменит.
      retry: (failureCount, error) => {
        const isClientError = isApiError(error) && error.status >= 400 && error.status < 500
        return !isClientError && failureCount < 1
      },
    },
  },
})

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {/* reducedMotion="user": если в системе включено «уменьшить движение», анимации motion отключаются */}
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={200}>
          <AuthProvider>{children}</AuthProvider>
        </TooltipProvider>
      </MotionConfig>

      {/* Тосты sonner. Сверху по центру, чтобы на телефоне не перекрывать нижнюю панель вкладок */}
      <Toaster
        theme="dark"
        position="top-center"
        toastOptions={{
          style: {
            background: 'var(--surface-2)',
            border: '1px solid var(--border-strong)',
            color: 'var(--text)',
            fontFamily: 'inherit',
            fontSize: '15px',
          },
        }}
      />
    </QueryClientProvider>
  )
}
