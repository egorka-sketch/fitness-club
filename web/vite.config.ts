import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Конфигурация сборщика Vite.
export default defineConfig({
  plugins: [
    react(), // JSX и «горячая» перезагрузка компонентов
    tailwindcss(), // Tailwind CSS v4 подключается плагином, отдельный postcss-конфиг не нужен
  ],
  resolve: {
    // Берём алиасы путей из tsconfig.json: "@/..." означает "src/..."
    tsconfigPaths: true,
  },
  server: {
    port: 5173,
    // В режиме разработки запросы /api/* уходят на Go-сервер.
    // Для браузера это тот же адрес (localhost:5173), поэтому cookie работают без CORS.
    // Пока включены моки (VITE_USE_MOCKS=true), запросы перехватывает MSW и до прокси они не доходят.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
