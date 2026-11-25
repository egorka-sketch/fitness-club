import type { ApiErrorCode } from '@/api/types'

/**
 * Ошибка, которую мок-сервер превращает в ответ { error, code } с нужным HTTP-статусом —
 * в том же формате, что и настоящий бэкенд (api.md, раздел 1).
 */
export class MockError extends Error {
  status: number
  code: ApiErrorCode

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message)
    this.name = 'MockError'
    this.status = status
    this.code = code
  }
}

/** Прервать обработку запроса с ошибкой. Тип never говорит TypeScript: дальше код не пойдёт */
export function fail(status: number, code: ApiErrorCode, message: string): never {
  throw new MockError(status, code, message)
}
