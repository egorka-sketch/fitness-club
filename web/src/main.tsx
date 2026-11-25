import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
// Шрифты лежат в node_modules и попадают в сборку: сайт не зависит от Google Fonts
import '@fontsource-variable/manrope'
import '@fontsource-variable/unbounded'
import './styles/index.css'
import { setUnauthorizedHandler } from './api/client'
import { keys } from './api/queries'
import { Providers, queryClient } from './app/providers'
import { router } from './app/router'

/*
 * Точка входа: с этого файла начинается работа приложения в браузере.
 */

/**
 * Моки (docs/frontend-plan.md, раздел 9). При VITE_USE_MOCKS=true до первого запроса
 * запускаем мок-сервер MSW. import() внутри условия — «динамический»: код моков лежит
 * отдельным файлом и скачивается, только если условие выполнилось. В боевой сборке
 * переменной нет, условие ложно — и моки в неё не попадают вовсе.
 */
async function startMocksIfNeeded(): Promise<void> {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    const { startMocks } = await import('./mocks/browser')
    await startMocks()
  }
}

// Сервер ответил 401 на обычный запрос — значит, вход «протух» (раздел 6.1):
// забываем пользователя и отправляем на вход, запомнив, где он был.
setUnauthorizedHandler(() => {
  queryClient.setQueryData(keys.me, null)
  const { pathname, search } = window.location
  if (pathname !== '/login') {
    void router.navigate(`/login?next=${encodeURIComponent(pathname + search)}`)
  }
})

void startMocksIfNeeded().then(() => {
  createRoot(document.getElementById('root')!).render(
    // StrictMode в режиме разработки дважды вызывает компоненты, чтобы раньше ловить ошибки
    <StrictMode>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  )
})
