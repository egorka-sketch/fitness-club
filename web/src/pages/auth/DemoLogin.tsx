import { useLogin } from '@/api/queries'
import type { Role } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { USE_MOCKS } from '@/lib/club'
import { toastError } from '@/lib/errors'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/mocks/demo'

const BUTTONS: Array<{ role: Role; label: string }> = [
  { role: 'client', label: 'Войти как клиент' },
  { role: 'admin', label: 'Войти как админ' },
]

/**
 * Три кнопки быстрого входа демо-аккаунтами (раздел 5.1). Показываются только в режиме
 * моков: с настоящим бэкендом компонент ничего не рисует.
 * Кнопки делают обычный POST /api/auth/login — тот же запрос, что и форма входа.
 */
export function DemoLogin() {
  const login = useLogin()
  if (!USE_MOCKS) return null

  return (
    <div className="rounded-card border border-dashed border-border-strong p-4">
      <p className="text-sm text-text-muted">
        Демо-режим: данные хранятся в браузере. Пароль всех аккаунтов — {DEMO_PASSWORD}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {BUTTONS.map(({ role, label }) => {
          const email = DEMO_ACCOUNTS[role]
          return (
            <Button
              key={role}
              variant="secondary"
              // login.variables — данные последнего вызова mutate: так видно, какая кнопка нажата
              loading={login.isPending && login.variables?.email === email}
              disabled={login.isPending}
              onClick={() =>
                login.mutate({ email, password: DEMO_PASSWORD }, { onError: toastError })
              }
            >
              {label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
