import { createBrowserRouter, Outlet, ScrollRestoration } from 'react-router'
import { AuthLayout } from '@/layouts/AuthLayout'
import { CabinetLayout } from '@/layouts/CabinetLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { AdminSchedule } from '@/pages/admin/AdminSchedule'
import { Login } from '@/pages/auth/Login'
import { Bookings } from '@/pages/client/Bookings'
import { ClientSchedule } from '@/pages/client/ClientSchedule'
import { Home } from '@/pages/client/Home'
import { MembershipPage } from '@/pages/client/MembershipPage'
import { Register } from '@/pages/auth/Register'
import { Landing } from '@/pages/public/Landing'
import { NotFound } from '@/pages/public/NotFound'
import { Pricing } from '@/pages/public/Pricing'
import { Schedule } from '@/pages/public/Schedule'
import { Trainers } from '@/pages/public/Trainers'
import { GuestOnly, RequireAuth, RequireRole } from './guards'
import { RouteError } from './RouteError'

/*
 * Все маршруты приложения (docs/frontend-plan.md, раздел 5).
 *
 * Маршруты вложены друг в друга, как матрёшка. У внешнего маршрута нет своего адреса —
 * он задаёт обёртку (layout или охранника) и рисует вложенную страницу через <Outlet />:
 *
 *   RequireAuth → RequireRole(client) → CabinetLayout → страница /app/bookings
 *
 */

/** Корень: общие для всех страниц вещи */
function Root() {
  return (
    <>
      {/* При переходе на новую страницу прокрутка возвращается наверх, при «Назад» — на прежнее место */}
      <ScrollRestoration />
      <Outlet />
    </>
  )
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      // ---------- Публичная часть: шапка + подвал ----------
      {
        element: <PublicLayout />,
        children: [
          { path: '/', element: <Landing /> },
          { path: '/schedule', element: <Schedule /> },
          { path: '/trainers', element: <Trainers /> },
          { path: '/pricing', element: <Pricing /> },
          // «*» — любой адрес, который не подошёл ни одному маршруту
          { path: '*', element: <NotFound /> },
        ],
      },

      // ---------- Вход и регистрация: только для гостей ----------
      {
        element: <GuestOnly />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: '/login', element: <Login /> },
              { path: '/register', element: <Register /> },
            ],
          },
        ],
      },

      // ---------- Кабинеты: только для вошедших, у каждой роли свой ----------
      {
        element: <RequireAuth />,
        children: [
          {
            element: <RequireRole roles={['client']} />,
            children: [
              {
                path: '/app',
                element: <CabinetLayout />,
                children: [
                  { index: true, element: <Home /> },
                  { path: 'schedule', element: <ClientSchedule /> },
                  { path: 'bookings', element: <Bookings /> },
                  { path: 'membership', element: <MembershipPage /> },
                ],
              },
            ],
          },
          {
            element: <RequireRole roles={['admin']} />,
            children: [
              {
                path: '/admin',
                element: <CabinetLayout />,
                children: [{ index: true, element: <AdminSchedule /> }],
              },
            ],
          },
        ],
      },
    ],
  },
])
