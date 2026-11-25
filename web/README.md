# Фронтенд «Импульс»

Веб-интерфейс фитнес-клуба: сайт, кабинет клиента и расписание администратора.
Работает с 15 эндпоинтами из `docs/api.md`.
Работает с Go-бэкендом из корня репозитория по контракту `docs/api.md`.

## Запуск

Нужен Node.js 22.22 или новее.

```bash
cd web
npm install
npm run dev        # http://localhost:5173
```

Остальные команды: `npm run build` (сборка в `dist/`), `npm run typecheck`, `npm run lint`, `npm run format`.

Демо-аккаунты в режиме моков (пароль у всех `impulse123`):
`client@impulse.ru` и `admin@impulse.ru`. На странице входа есть кнопки «Войти как…».

## Моки и настоящий бэкенд

Режим задаёт переменная `VITE_USE_MOCKS` в файле `web/.env.development`.

- `VITE_USE_MOCKS=true` — бэкенд не нужен. Запросы к `/api/*` перехватывает MSW (Service Worker) и отвечает из «базы» в `localStorage`. Сбросить данные — кнопка «Сбросить демо-данные» в подвале сайта.
- `VITE_USE_MOCKS=false` или переменной нет — запросы идут на Go-сервер. В разработке Vite проксирует `/api` на `http://localhost:8080` (см. `vite.config.ts`), поэтому запусти бэкенд на этом порту и перезапусти `npm run dev`.

Код страниц при переключении не меняется: они всегда делают обычный `fetch('/api/…')`. В боевую сборку (`npm run build`) моки не попадают.

## Архитектура

```
src/
  main.tsx        точка входа: запускает моки (если включены) и приложение
  app/            роутер, проверка входа и ролей (guards), провайдеры
  api/            client.ts — fetch и разбор ошибок; types.ts — модели из api.md;
                  queries.ts и adminQueries.ts — хуки TanStack Query
  lib/            даты, форматы, таблица ошибок (errors.ts), состояние карточки занятия (session.ts)
  components/ui/  кнопка, поле, модалка и другие базовые детали
  components/domain/  карточка занятия, расписание, абонемент, форма занятия
  layouts/        шапка и подвал сайта, каркас кабинетов
  pages/          страницы: public, auth, client, admin
  mocks/          мок-сервер: db.ts (данные и бизнес-правила), seed.ts, handlers/
  styles/         index.css — цвета, шрифты и анимации дизайн-системы
```

Как проходит запрос:

1. Страница вызывает хук, например `useSessions({ from, to })` из `api/queries.ts`.
2. Хук через `request()` из `api/client.ts` делает `fetch('/api/sessions?…')`.
3. Ответ попадает в кэш TanStack Query под ключом `['sessions', params]`; страница получает данные и флаги загрузки и ошибки.
4. После изменения (запись, отмена, правка) хук-мутация помечает связанные ключи устаревшими, и то, что на экране, перезапрашивается само.
5. Ошибка приходит как `{ error, code }`. Таблица `lib/errors.ts` по `code` решает, что показать: тост, текст под полем формы или модалку.

Маршруты в `app/router.tsx` вложены: охранник (`RequireAuth` → `RequireRole`) → layout → страница. Пользователь загружается один раз запросом `GET /api/auth/me` и доступен через `useAuth()`.

## Что почитать первым

`api/client.ts`, `api/queries.ts`, `app/router.tsx`, `app/guards.tsx`, `lib/session.ts`, `lib/errors.ts` — около 700 строк, на них держится всё остальное.

Вопросы к контракту и решения, принятые в моках, записаны в разделе 13 файла `docs/frontend-plan.md`.

## Какой экран какой эндпоинт вызывает

| Экран                     | Адрес                        | Эндпоинты                                                                     |
| ------------------------- | ---------------------------- | ----------------------------------------------------------------------------- |
| Лендинг                   | `/`                          | `GET /class-types`, `GET /trainers`, `GET /tariffs`                           |
| Расписание                | `/schedule`, `/app/schedule` | `GET /sessions`, `POST /sessions/{id}/bookings`, `POST /bookings/{id}/cancel` |
| Тренеры                   | `/trainers`                  | `GET /trainers`                                                               |
| Тарифы                    | `/pricing`                   | `GET /tariffs`                                                                |
| Вход, регистрация         | `/login`, `/register`        | `POST /auth/login`, `POST /auth/register`                                     |
| Главная кабинета          | `/app`                       | `GET /me/memberships`, `GET /me/bookings`, `GET /sessions`                    |
| Мои записи                | `/app/bookings`              | `GET /me/bookings`, `POST /bookings/{id}/cancel`                              |
| Абонемент                 | `/app/membership`            | `GET /me/memberships`, `GET /tariffs`, `POST /me/memberships`                 |
| Расписание администратора | `/admin`                     | `GET /sessions`, `POST /sessions`, `POST /sessions/{id}/cancel`               |

`GET /auth/me` вызывается один раз при загрузке любого экрана, `POST /auth/logout` — кнопкой «Выйти».
