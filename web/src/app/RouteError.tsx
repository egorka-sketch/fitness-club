import { useRouteError } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'

/**
 * Экран на случай ошибки в коде страницы. Роутер ловит исключение при отрисовке и
 * показывает этот компонент вместо пустого экрана (errorElement в router.tsx).
 */
export function RouteError() {
  const error = useRouteError()
  console.error(error)

  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="flex w-full max-w-md flex-col items-stretch gap-4">
        <ErrorState title="Что-то пошло не так" />
        <Button variant="secondary" onClick={() => window.location.assign('/')}>
          Вернуться на главную
        </Button>
      </div>
    </div>
  )
}
