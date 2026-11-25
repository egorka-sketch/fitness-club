import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

/*
 * Запуск мок-сервера в браузере (docs/frontend-plan.md, раздел 9).
 *
 * MSW регистрирует Service Worker (файл public/mockServiceWorker.js). Он стоит между
 * страницей и сетью: перехватывает fetch-запросы на /api/* и отвечает на них кодом из
 * папки handlers. Сами страницы об этом не знают — они делают обычный fetch, поэтому при
 * переходе на настоящий бэкенд в них ничего менять не придётся.
 *
 * Этот файл подключается только из main.tsx и только при VITE_USE_MOCKS=true.
 */
export async function startMocks(): Promise<void> {
  const worker = setupWorker(...handlers)
  await worker.start({
    // Запросы без обработчика (шрифты, картинки, модули Vite) пропускаем в сеть как есть
    onUnhandledFrame: 'bypass',
    // Не писать в консоль строку о каждом перехваченном запросе
    quiet: true,
  })
}
