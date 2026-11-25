import { Link, Outlet } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { PulseLine } from '@/components/brand/PulseLine'

/**
 * Каркас страниц входа и регистрации (раздел 5.1): экран пополам. Слева брендовая панель
 * с линией пульса и слоганом (на телефоне скрыта), справа — форма текущей страницы.
 */
export function AuthLayout() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Брендовая панель. Слои фона по разделу 4.4: сетка, лаймовое пятно, шум */}
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface-1 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="absolute inset-0 bg-grid opacity-60" />
        <div aria-hidden className="absolute -top-1/4 -left-1/4 size-[140%] bg-glow" />
        <div aria-hidden className="absolute inset-0 bg-noise opacity-[0.035]" />

        <Link to="/" aria-label="Импульс — на главную" className="relative w-fit rounded-control">
          <Logo size="lg" />
        </Link>

        <div className="relative">
          <PulseLine mode="draw" className="mb-10 w-full" />
          <p className="heading-1">
            Держи
            <br />
            свой ритм
          </p>
          <p className="mt-5 max-w-md text-lg text-text-muted">
            Расписание, абонемент и записи на тренировки — в одном кабинете.
          </p>
        </div>

        {/* Пустой блок: прижимает слоган к середине панели (justify-between делит место на троих) */}
        <div aria-hidden />
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-6 lg:px-12">
        {/* На телефоне панели нет, поэтому логотип показываем над формой */}
        <Link to="/" aria-label="Импульс — на главную" className="w-fit rounded-control lg:hidden">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
