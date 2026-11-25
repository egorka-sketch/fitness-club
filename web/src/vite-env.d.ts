// Типы переменных окружения. Vite отдаёт в браузер только переменные с префиксом VITE_.
interface ImportMetaEnv {
  /** 'true' — работать на моках MSW, иначе — ходить в настоящий бэкенд */
  readonly VITE_USE_MOCKS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
