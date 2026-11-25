import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import prettier from 'eslint-config-prettier'

export default defineConfig([
  // dist — результат сборки, mockServiceWorker.js — сгенерированный файл MSW
  globalIgnores(['dist', 'public/mockServiceWorker.js']),
  {
    files: ['**/*.{ts,tsx,js}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended, // правила хуков React
      prettier, // выключает правила, которые спорят с форматированием Prettier
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
])
