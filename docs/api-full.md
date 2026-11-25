# API фитнес-клуба «Импульс»

Это контракт между фронтендом и бэкендом. Фронт пишется строго по нему (сначала на моках), бэкенд потом реализует ровно то же самое. Если что-то меняется — сначала правим этот файл, потом код с обеих сторон.

Приоритеты: **P0** — обязательно для курсовой, **P1** — делаем, если хватает времени (фронт должен скрывать соответствующие экраны, если эндпоинт отвечает 404 или 501).

---

## 1. Общие правила

| Что | Как |
|---|---|
| Базовый путь | `/api` |
| Формат | JSON, UTF-8, заголовок `Content-Type: application/json` |
| Авторизация | JWT в httpOnly-cookie `access_token` (`SameSite=Lax`, `Path=/`, срок 7 дней). Фронт токен не видит и не хранит: браузер сам отправляет cookie, во всех запросах `credentials: "same-origin"` |
| Роли | `client` — клиент, `trainer` — тренер, `admin` — администратор |
| Даты | `"YYYY-MM-DD"`, например `"2026-11-16"` |
| Дата и время | RFC 3339 со смещением часового пояса клуба (Europe/Samara, +04:00): `"2026-11-16T19:00:00+04:00"` |
| Деньги | целое число рублей: `3500` |
| Списки | всегда объект `{"items": [...], "total": 42}`, где `total` — сколько всего записей без учёта `limit`/`offset` |
| Пагинация | `limit` (по умолчанию 20, от 1 до 100) и `offset` (по умолчанию 0, не меньше 0) |
| id | целые числа |

### Ошибки

Любая ошибка возвращается в одном формате:

```json
{ "error": "Свободных мест нет", "code": "no_seats" }
```

- `error` — сообщение на русском, фронт может показать его пользователю как есть;
- `code` — машиночитаемый код, по нему фронт решает, что именно нарисовать.

| HTTP | code | Когда |
|---|---|---|
| 400 | `validation_error` | неверные данные запроса, параметры, JSON |
| 401 | `unauthorized` | нет cookie или токен недействителен |
| 401 | `invalid_credentials` | неверный email или пароль при входе |
| 403 | `forbidden` | роль не позволяет это действие |
| 404 | `not_found` | объект не найден |
| 409 | `email_taken` | email уже зарегистрирован |
| 409 | `no_active_membership` | у клиента нет действующего абонемента на дату занятия |
| 409 | `no_visits_left` | в абонементе закончились посещения |
| 409 | `no_seats` | на занятии нет свободных мест |
| 409 | `already_booked` | клиент уже записан на это занятие |
| 409 | `session_unavailable` | занятие отменено или уже началось |
| 409 | `cancel_too_late` | до начала занятия меньше 2 часов, отменить нельзя |
| 409 | `attendance_too_early` | отмечать посещение можно не раньше чем за 15 минут до начала |
| 409 | `has_active_membership` | у клиента уже есть действующий или будущий абонемент |
| 409 | `trainer_busy` | у тренера в это время уже есть занятие |
| 409 | `room_busy` | зал в это время занят |
| 409 | `capacity_below_booked` | вместимость меньше, чем уже записано людей |
| 409 | `has_sessions` | у вида занятий есть занятия в расписании, удалить нельзя |
| 500 | `internal` | внутренняя ошибка |

---

## 2. Модели (что приходит в ответах)

### User

```json
{
  "id": 7,
  "name": "Иванов Иван Иванович",
  "email": "ivanov@mail.ru",
  "phone": "+79171234567",
  "birth_day": "2001-03-15",
  "role": "client",
  "created_at": "2026-11-01T12:30:00+04:00"
}
```

`phone` может быть `null`. Пароль и его хэш никогда не возвращаются.

### Trainer (публичная карточка тренера)

```json
{
  "id": 3,
  "name": "Петров Пётр",
  "specialization": "Функциональный тренинг, кроссфит",
  "bio": "Мастер спорта по тяжёлой атлетике, тренирую 8 лет.",
  "experience_years": 8,
  "photo_url": null
}
```

`id` совпадает с `id` пользователя-тренера. `photo_url` может быть `null` — тогда фронт рисует аватар с инициалами.

### Tariff (тариф)

```json
{
  "id": 2,
  "name": "Стандарт",
  "description": "12 групповых занятий в течение месяца",
  "duration_days": 30,
  "visits_limit": 12,
  "price": 3500,
  "is_active": true
}
```

`visits_limit: null` — безлимит.

### Membership (абонемент клиента)

```json
{
  "id": 15,
  "user": { "id": 7, "name": "Иванов Иван Иванович" },
  "tariff": { "id": 2, "name": "Стандарт", "visits_limit": 12, "duration_days": 30 },
  "start_date": "2026-11-10",
  "end_date": "2026-12-09",
  "visits_left": 9,
  "status": "active",
  "price": 3500,
  "created_at": "2026-11-10T10:00:00+04:00"
}
```

- `visits_left: null` — безлимит.
- `price` — цена на момент покупки (тариф потом может подорожать).
- `status` вычисляет сервер:
  - `upcoming` — сегодня раньше `start_date`;
  - `active` — сегодня между `start_date` и `end_date` и посещения есть (или безлимит);
  - `used_up` — срок не истёк, но `visits_left = 0`;
  - `expired` — сегодня позже `end_date`.

### ClassType (вид занятий)

```json
{
  "id": 1,
  "name": "Функциональный тренинг",
  "description": "Круговая тренировка на всё тело с собственным весом и свободными весами.",
  "duration_min": 60,
  "intensity": "high",
  "color": "lime"
}
```

- `intensity`: `low` | `medium` | `high`.
- `color` — ключ из фиксированной палитры: `lime` | `cyan` | `violet` | `orange` | `pink` | `amber`. Хранится ключ, а не hex: конкретные цвета задаёт дизайн-система фронта.

### Session (занятие в расписании)

```json
{
  "id": 101,
  "class_type": { "id": 1, "name": "Функциональный тренинг", "color": "lime", "intensity": "high" },
  "trainer": { "id": 3, "name": "Петров Пётр", "photo_url": null },
  "starts_at": "2026-11-16T19:00:00+04:00",
  "ends_at": "2026-11-16T20:00:00+04:00",
  "room": "Зал 1",
  "capacity": 16,
  "booked_count": 13,
  "status": "scheduled",
  "my_booking": { "id": 555, "status": "booked" }
}
```

- `ends_at` сервер считает сам: `starts_at + class_type.duration_min`.
- `booked_count` — записи со статусами `booked` и `attended`.
- `status`: `scheduled` | `cancelled`.
- `my_booking` — запись текущего пользователя на это занятие (если он клиент и записан, статус не `cancelled`), иначе `null`. Для гостей и не-клиентов всегда `null`.

### Booking (запись на занятие)

```json
{
  "id": 555,
  "session": { "...": "объект Session целиком" },
  "user": { "id": 7, "name": "Иванов Иван Иванович", "phone": "+79171234567" },
  "status": "booked",
  "created_at": "2026-11-13T09:12:00+04:00",
  "cancelled_at": null
}
```

`status`: `booked` — записан, `cancelled` — отменено, `attended` — пришёл, `missed` — не пришёл.

---

## 3. Бизнес-правила

1. **Запись на занятие** (только клиент). Должно выполняться всё сразу:
   - занятие `scheduled` и ещё не началось, иначе `session_unavailable`;
   - клиент ещё не записан (нет записи `booked`/`attended`), иначе `already_booked`;
   - есть свободные места `booked_count < capacity`, иначе `no_seats`. Проверка и вставка — в одной транзакции с блокировкой строки занятия (`SELECT ... FOR UPDATE`), чтобы двое не заняли последнее место одновременно;
   - есть абонемент, действующий на **дату занятия**, иначе `no_active_membership`;
   - в нём остались посещения (или безлимит), иначе `no_visits_left`.

   При успехе посещение **списывается сразу при записи** (`visits_left - 1`), а в записи запоминается, с какого абонемента оно списано.
2. **Отмена записи клиентом** — не позже чем за **2 часа** до начала, иначе `cancel_too_late`. Посещение возвращается в абонемент.
3. **Отмена занятия администратором** — все активные записи переходят в `cancelled`, посещения возвращаются.
4. **Отметка посещения** (тренер этого занятия или админ): `booked` → `attended` или `missed`, не раньше чем за 15 минут до начала (`attendance_too_early`). Посещение уже списано при записи, поэтому `missed` его не возвращает.
5. **Расписание.** У тренера не может быть двух пересекающихся занятий (`trainer_busy`), в одном зале тоже (`room_busy`). Вместимость нельзя сделать меньше числа записавшихся (`capacity_below_booked`).
6. **Покупка абонемента клиентом** возможна, только если у него нет абонемента со статусом `active` или `upcoming` (`has_active_membership`). Абонемент начинается сегодня, `end_date = start_date + duration_days - 1`, `visits_left = visits_limit`. Оплата не реализуется: на фронте это подтверждение в модальном окне.
7. **Регистрация** всегда создаёт роль `client`. Email уникален без учёта регистра, пароль не короче 8 символов, хранится только bcrypt-хэш.
8. **Тренер** — это пользователь с ролью `trainer` плюс профиль (специализация, описание, стаж, фото). Профиль создаётся пустым автоматически, когда пользователю назначают эту роль.

---

## 4. Права доступа

| Ресурс | Гость | client | trainer | admin |
|---|---|---|---|---|
| Тарифы, виды занятий, тренеры, расписание — чтение | ✓ | ✓ | ✓ | ✓ |
| Свой профиль, свои абонементы и записи | | ✓ | ✓ (профиль) | ✓ (профиль) |
| Запись на занятие, отмена, покупка абонемента | | ✓ | | |
| Список записавшихся и отметка посещений | | | свои занятия | все |
| Пользователи, тарифы, виды занятий, расписание — изменение | | | | ✓ |
| Статистика | | | | ✓ |

---

## 5. Эндпоинты

Обозначения в колонке «Доступ»: `public` — без входа, `auth` — любой вошедший, роли — через запятую.

### 5.1 Авторизация

| | Метод и путь | Доступ | Тело запроса | Ответ |
|---|---|---|---|---|
| P0 | `POST /api/auth/register` | public | `{name, email, phone?, birth_day, password}` | `201 User` + cookie. Ошибки: `validation_error`, `email_taken` |
| P0 | `POST /api/auth/login` | public | `{email, password}` | `200 User` + cookie. Ошибка: `invalid_credentials` |
| P0 | `POST /api/auth/logout` | auth | — | `204`, cookie удаляется |
| P0 | `GET /api/auth/me` | auth | — | `200 User` или `401` — так фронт узнаёт, вошёл ли пользователь |

### 5.2 Мой профиль

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `PUT /api/me` | auth | `{name, phone, birth_day}` | `200 User` |
| P1 | `PUT /api/me/password` | auth | `{old_password, new_password}` | `204`. Ошибка: `invalid_credentials`, если старый пароль неверный |
| P0 | `GET /api/me/memberships` | client | — | `200 {items: Membership[], total}`: сначала `active`/`upcoming`, потом остальные по убыванию `start_date` |
| P0 | `POST /api/me/memberships` | client | `{tariff_id}` | `201 Membership`. Ошибки: `has_active_membership`, `not_found` (тариф не найден или в архиве) |
| P0 | `GET /api/me/bookings` | client | `scope=upcoming\|past`, `limit`, `offset` | `200 {items: Booking[], total}`. `upcoming` — занятия, которые ещё не закончились, по возрастанию времени; `past` — прошедшие, по убыванию |

### 5.3 Пользователи (админка)

Это эндпоинты из лабы 8, расширенные под клуб.

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `GET /api/users` | admin | `name`, `role`, `min_age`, `max_age`, `limit`, `offset` | `200 {items: User[], total}` |
| P0 | `GET /api/users/{id}` | admin | — | `200 User` |
| P0 | `POST /api/users` | admin | `{name, email, phone?, birth_day, role, password}` | `201 User`. Ошибка: `email_taken` |
| P0 | `PUT /api/users/{id}` | admin | `{name, email, phone?, birth_day, role}` | `200 User` |
| P0 | `DELETE /api/users/{id}` | admin | — | `204`; абонементы и записи пользователя удаляются каскадно |

### 5.4 Тренеры

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `GET /api/trainers` | public | — | `200 {items: Trainer[], total}` |
| P0 | `GET /api/trainers/{id}` | public | — | `200 Trainer` |
| P1 | `PUT /api/trainers/{id}` | admin или сам тренер | `{specialization, bio, experience_years, photo_url}` | `200 Trainer` |

### 5.5 Виды занятий

| | Метод и путь | Доступ | Тело | Ответ |
|---|---|---|---|---|
| P0 | `GET /api/class-types` | public | — | `200 {items: ClassType[], total}` |
| P0 | `POST /api/class-types` | admin | `{name, description, duration_min, intensity, color}` | `201 ClassType` |
| P0 | `PUT /api/class-types/{id}` | admin | то же | `200 ClassType` |
| P0 | `DELETE /api/class-types/{id}` | admin | — | `204`. Ошибка: `has_sessions` |

### 5.6 Тарифы

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `GET /api/tariffs` | public | `include_inactive=true` (только для admin) | `200 {items: Tariff[], total}`, по возрастанию цены |
| P0 | `POST /api/tariffs` | admin | `{name, description, duration_days, visits_limit, price}` | `201 Tariff` |
| P0 | `PUT /api/tariffs/{id}` | admin | то же + `is_active` | `200 Tariff` |
| P0 | `DELETE /api/tariffs/{id}` | admin | — | `204`. Тариф не удаляется, а уходит в архив (`is_active = false`), потому что на него ссылаются абонементы |

### 5.7 Абонементы (админка)

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `GET /api/memberships` | admin | `user_id`, `status`, `limit`, `offset` | `200 {items: Membership[], total}` |
| P0 | `POST /api/memberships` | admin | `{user_id, tariff_id, start_date}` | `201 Membership`. Ошибка: `has_active_membership` |

### 5.8 Расписание

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `GET /api/sessions` | public | `from`, `to` (даты, обязательны, диапазон не больше 31 дня), `class_type_id`, `trainer_id`, `include_cancelled=true` | `200 {items: Session[], total}`, по возрастанию `starts_at`, без пагинации. Без `include_cancelled` отменённые занятия не возвращаются |
| P0 | `GET /api/sessions/{id}` | public | — | `200 Session` |
| P0 | `POST /api/sessions` | admin | `{class_type_id, trainer_id, starts_at, room, capacity}` | `201 Session`. Ошибки: `trainer_busy`, `room_busy`, `validation_error` |
| P0 | `PUT /api/sessions/{id}` | admin | то же | `200 Session`. Ошибки: те же + `capacity_below_booked` |
| P0 | `POST /api/sessions/{id}/cancel` | admin | — | `200 Session` со `status: "cancelled"`; записи отменяются, посещения возвращаются |
| P0 | `GET /api/sessions/{id}/bookings` | trainer (своё занятие), admin | — | `200 {items: Booking[], total}`, кроме отменённых, по имени клиента |

### 5.9 Записи

| | Метод и путь | Доступ | Тело / параметры | Ответ |
|---|---|---|---|---|
| P0 | `POST /api/sessions/{id}/bookings` | client | — | `201 Booking`. Ошибки: `session_unavailable`, `already_booked`, `no_seats`, `no_active_membership`, `no_visits_left` |
| P0 | `POST /api/bookings/{id}/cancel` | client (своя запись) | — | `200 Booking`. Ошибка: `cancel_too_late` |
| P0 | `PATCH /api/bookings/{id}` | trainer (своё занятие), admin | `{status: "attended" \| "missed"}` | `200 Booking`. Ошибка: `attendance_too_early` |
| P0 | `GET /api/bookings` | admin | `user_id`, `session_id`, `limit`, `offset` | `200 {items: Booking[], total}` по убыванию времени занятия |

### 5.10 Статистика

| | Метод и путь | Доступ | Параметры | Ответ |
|---|---|---|---|---|
| P1 | `GET /api/admin/stats` | admin | `from`, `to` (даты) | `200 Stats` (ниже) |

```json
{
  "clients_total": 148,
  "active_memberships": 96,
  "revenue": 214500,
  "sessions_count": 84,
  "bookings_count": 1012,
  "occupancy_rate": 0.78,
  "attendance_rate": 0.91,
  "by_class_type": [
    { "class_type_id": 1, "name": "Функциональный тренинг", "color": "lime", "sessions": 20, "bookings": 290, "occupancy_rate": 0.9 }
  ],
  "by_day": [
    { "date": "2026-11-10", "bookings": 140, "attended": 128 }
  ]
}
```

- `revenue` — сумма `price` абонементов, купленных в периоде;
- `occupancy_rate` — доля занятых мест: записи `booked`/`attended` к сумме `capacity` неотменённых занятий периода;
- `attendance_rate` — `attended / (attended + missed)`.

---

## 6. Что поменять в текущем коде бэкенда (из лабы 8)

- У `User` добавить `email`, `phone`, `created_at` и хэш пароля; поле `name` оставить как есть.
- `GET /api/users` должен возвращать `{items, total}`, а не голый массив (нужен `SELECT count(*)` с теми же условиями).
- `writeJsonError` дополнить полем `code`, а `handleError` научить различать ошибки репозиториев (вместо одного «пользователь не найден»).
- Все маршруты, кроме публичных, закрыть middleware, которое читает JWT из cookie и кладёт пользователя в `context`; проверку роли сделать отдельной обёрткой.
