# План: остаток бэкенда и отчёта

Составлен 25.11.2026. По нему работаем дальше, в том числе после перехода чата на бесплатный тариф.
Отмечай `[x]`, когда этап готов, чтобы в любом новом чате было видно, где мы остановились.

## Как работаем

- **Контракт — `docs/api.md`.** Фронт и контракт не меняем: фронт уже написан под него.
- **Код бэкенда пишет Георгий.** ИИ-помощник проверяет код, подсказывает и объясняет.
  Код целиком пишет только по прямой просьбе.
- **Эталон бизнес-правил — `web/src/mocks/db.ts`.** Это та же логика на TypeScript, по которой
  фронт работает в режиме моков: `createBooking`, `cancelBooking`, `createMembership`,
  `cancelSession`, `listUserBookings`. Порядок проверок и тексты ошибок бери оттуда.
- **После каждого этапа:**
  1. `gofmt -l .`, `go vet ./...`, `go test ./...`;
  2. проверка на живом фронте;
  3. `git commit`;
  4. галочка здесь.
- **Как начать новый чат:** «Продолжаем курсовую по `docs/backend-plan.md`, этап N. Вот код: …».

## Что уже готово

- [x] Схема БД и сид: `migrations/001–003`. В базе 5 тренеров, 6 видов занятий, 5 тарифов (4 в продаже),
  около 560 занятий, 32 пользователя, записи.
- [x] Авторизация (лабы 9 и 10):
  - регистрация, вход, выход, `/me`;
  - JWT с `jti` в cookie;
  - `RequireAuth`, `RequireRole`, `Optional`;
  - CSRF.
- [x] Фронт целиком (`web/`).
- [x] Отчёт: разделы 1–5, 7–9 и список источников.

## Этап 0. Подготовка (15 минут)

- [ ] `go mod tidy && go test ./...` — подтянуть `golang-jwt` и убедиться, что всё зелёное.
- [ ] Проект пока не под git. Нужно:
  1. `git init`;
  2. сделать первый коммит (`.gitignore` уже настроен);
  3. создать репозиторий `fitness-club` на GitHub и отправить код.
  
  Папка `report/` уже в `.gitignore`, отчёт в репозиторий не попадёт.
- [ ] Запустить связку для проверки:
  ```bash
  docker compose down -v && docker compose up -d   # пересоздать базу: даты в сиде отсчитываются от дня её создания
  go run ./cmd/server                  # :8080
  # в web/.env.development поставить VITE_USE_MOCKS=false, затем:
  cd web && npm run dev                # http://localhost:5173
  ```
  Вход: `client@impulse.ru` / `admin@impulse.ru`, пароль `impulse123`.
  Пока эндпоинт не написан, фронт получает 404 на его страницах. Так и видно, что осталось.

## Общий каркас (заводится на этапе 1)

**Раскладка.** Как у `User`:
- в `repository/<сущность>.go` — структуры, интерфейс репозитория и ошибки;
- реализация на pgx — рядом, например `repository/<сущность>_pg.go`;
- хендлеры — в `handler/<сущность>.go`.

Ниже предложены имена типов. По ним рисуется диаграмма классов (раздел 6 отчёта).
Если меняешь имя — скажи, чтобы диаграмма совпала с кодом.

**Список.** Добавить в `handler/handler.go` один общий тип:
```go
type listResponse[T any] struct {
    Items []T `json:"items"`
    Total int `json:"total"`
}
```
Пустой список должен уйти как `[]`, а не `null`, иначе фронт упадёт на `.map`.

**Время:**
- в ответах время в поясе клуба: `t.In(clubTZ).Format(time.RFC3339)`, даты — `Format(time.DateOnly)`;
- «сегодня» тоже по клубу: `time.Now().In(clubTZ)`. В SQL `CURRENT_DATE` не используй:
  в Docker база живёт в UTC, и с 00:00 до 04:00 по Самаре «сегодня» у неё вчерашнее.
  Передавай дату параметром из Go.

**Ошибки.** Каждую новую ошибку репозитория добавляй в таблицу `knownErrors` в `handler.go`
(статус, код, текст). Тексты как в моке:

| Ошибка в Go | HTTP | code | Текст |
|---|---|---|---|
| `ErrHasActiveMembership` | 409 | `has_active_membership` | У клиента уже есть действующий абонемент |
| `ErrSessionUnavailable` | 409 | `session_unavailable` | Занятие отменено или уже началось |
| `ErrAlreadyBooked` | 409 | `already_booked` | Вы уже записаны на это занятие |
| `ErrNoSeats` | 409 | `no_seats` | Свободных мест нет |
| `ErrNoActiveMembership` | 409 | `no_active_membership` | Нет абонемента, действующего на дату занятия |
| `ErrNoVisitsLeft` | 409 | `no_visits_left` | В абонементе закончились посещения |
| `ErrCancelTooLate` | 409 | `cancel_too_late` | Отменить запись можно не позже чем за 2 часа до начала |
| `ErrTrainerBusy` | 409 | `trainer_busy` | У тренера в это время уже есть занятие |
| `ErrRoomBusy` | 409 | `room_busy` | Зал в это время занят |
| `ErrBadReference` | 400 | `validation_error` | Вид занятий или тренер не найден |

**`NewHandler`.** Новые репозитории добавляй параметрами по мере появления. В `auth_test.go`
вместо ненужных передавай `nil`. Поле для репозитория занятий назови `schedule`, а не `sessions`:
`sessions` уже занято хранилищем сессий входа.

**pgx.** Ошибку из базы разбирают так: `var pgErr *pgconn.PgError; errors.As(err, &pgErr)`,
дальше `pgErr.Code` (`23505`, `23P01`, `23503`) и `pgErr.ConstraintName`. Пример — `UserRepo.Create`.

---

## Этап 1. Справочники — эндпоинты 5–7 (≈1,5–2 ч, 25.11)

- [ ] **Модели.** `repository/catalog.go`: `Trainer`, `ClassType`, `Tariff` и интерфейс
  ```go
  type CatalogRepository interface {
      ListClassTypes(ctx context.Context) ([]ClassType, error)  // ORDER BY name
      ListTrainers(ctx context.Context) ([]Trainer, error)      // ORDER BY name
      ListActiveTariffs(ctx context.Context) ([]Tariff, error)  // WHERE is_active ORDER BY price
  }
  ```
  NULL-поля — указатели: `PhotoURL *string`, `VisitsLimit *int`.
  Удобно `pgx.CollectRows(rows, pgx.RowToStructByName[Trainer])` с тегами `db:"…"`.
- [ ] **Хендлеры.** `handler/catalog.go`: `ListClassTypes`, `ListTrainers`, `ListTariffs` → `200 listResponse`.
  Для справочников можно отдавать структуры репозитория с json-тегами: поля совпадают с api.md один в один.
- [ ] **Маршруты** в `main.go` без middleware: `GET /api/class-types`, `/api/trainers`, `/api/tariffs`.
- [ ] **Тест.** Хендлер с фейковым репозиторием: пустой список приходит как `"items":[]`.
- **Готово, когда** на страницах «Тренеры» и «Тарифы» данные из базы: 5 тренеров, 4 тарифа без «Утреннего».

## Этап 2. Абонементы — эндпоинты 14–15 (≈2–3 ч, 26.11)

- [ ] **Модель.** `repository/membership.go`: `Membership` — поля таблицы плюс `UserName`, `TariffName`,
  `VisitsLimit *int`, `DurationDays` (их даёт JOIN с `users` и `tariffs`), `VisitsLeft *int`.
  ```go
  type MembershipRepository interface {
      ListByUser(ctx context.Context, userID int) ([]Membership, error)
      Buy(ctx context.Context, userID, tariffID int, today time.Time) (Membership, error)
  }
  ```
- [ ] **Статус** считает Go, а не база: `membershipStatus(m, today)`, по таблице из api.md:
  - `end_date < today` → `expired`;
  - иначе `visits_left == 0` → `used_up`;
  - иначе `active`.
- [ ] **`GET /api/me/memberships`** (`client`). Сортировка `ORDER BY start_date DESC, id DESC`.
  Ответ вложенный (`user{id,name}`, `tariff{id,name,visits_limit,duration_days}`), поэтому нужна
  `MembershipResponse` и `toMembershipResp`, как у `User`.
- [ ] **`POST /api/me/memberships`** `{tariff_id}` (`client`). Транзакция:
  1. тариф `WHERE id=$1 AND is_active`; нет строки → `ErrNotFound` (404);
  2. есть ли действующий: `end_date >= today AND (visits_left IS NULL OR visits_left > 0)` →
     `ErrHasActiveMembership`. Исчерпанный (`used_up`) не мешает купить новый;
  3. `INSERT`: `start_date = today`, `end_date = today + duration_days − 1`,
     `visits_left = visits_limit`, `price` из тарифа → `201`.
  
  Чтобы два одновременных запроса не купили два абонемента, первой строкой транзакции поставь
  `SELECT 1 FROM users WHERE id=$1 FOR UPDATE`. Второй запрос подождёт первый, и это хорошая тема для защиты.
- [ ] **Тесты:**
  - табличный тест `membershipStatus`: истёк, исчерпан, активен, безлимит;
  - валидация `tariff_id` (нет, 0, строка) → 400.
- **Готово, когда:**
  - у Ивана на странице «Абонемент» виден «Стандарт» с 7 посещениями;
  - новый зарегистрированный клиент покупает тариф;
  - повторная покупка даёт сообщение «уже есть действующий».

## Этап 3. Расписание: просмотр — эндпоинт 8 (≈3–4 ч, 26.11)

- [ ] **Модель.** `repository/session.go`: `Session` — поля занятия плюс данные вида занятий
  (`name`, `color`, `intensity`) и тренера (`name`, `photo_url`), `BookedCount int`, `MyBookingID *int`.
  ```go
  type SessionFilter struct {
      From, To         time.Time // начало дня From и начало дня To+1 в поясе клуба
      ClassTypeID      *int
      TrainerID        *int
      IncludeCancelled bool
      ViewerID         int // id клиента для my_booking; 0 — гость или админ
  }
  type SessionRepository interface {
      List(ctx context.Context, f SessionFilter) ([]Session, error)
      GetByID(ctx context.Context, id, viewerID int) (Session, error)
      Create(ctx context.Context, s NewSession) (Session, error)  // этап 5
      Cancel(ctx context.Context, id int) (Session, error)        // этап 5
  }
  ```
- [ ] **SQL.** Один запрос, без склейки строк, необязательные фильтры через `IS NULL`:
  ```sql
  SELECT s.id, s.starts_at, s.ends_at, s.room, s.capacity, s.status,
         ct.id, ct.name, ct.color, ct.intensity, t.id, t.name, t.photo_url,
         (SELECT count(*) FROM bookings b WHERE b.session_id = s.id AND b.status = 'booked') AS booked_count,
         mb.id AS my_booking_id
  FROM sessions s
  JOIN class_types ct ON ct.id = s.class_type_id
  JOIN trainers t     ON t.id = s.trainer_id
  LEFT JOIN bookings mb ON mb.session_id = s.id AND mb.user_id = $6 AND mb.status = 'booked'
  WHERE s.starts_at >= $1 AND s.starts_at < $2
    AND ($3::int IS NULL OR s.class_type_id = $3)
    AND ($4::int IS NULL OR s.trainer_id = $4)
    AND ($5 OR s.status = 'scheduled')
  ORDER BY s.starts_at, s.id
  ```
  Этот `SELECT … FROM … JOIN` вынеси в константу и функцию `scanSession`: он понадобится
  в `GetByID` и в записях (`Booking` содержит `Session` целиком).
- [ ] **Хендлер** `ListSessions` проверяет параметры, тексты ошибок как в `mocks/handlers/sessions.ts`:
  - `from` и `to` обязательны (`time.ParseInLocation(time.DateOnly, …, clubTZ)`);
  - `to >= from`, разница не больше 30 дней (31 день включительно);
  - `class_type_id` и `trainer_id` — положительные числа, если переданы;
  - `include_cancelled=true`.
  
  `ViewerID` берётся из `auth.PrincipalFrom`, только если роль `client`.
- [ ] **Маршрут.** `GET /api/sessions` — через `auth.Optional(jm, sessions, h.ListSessions)`.
- [ ] **Тест.** Табличный тест параметров: нет `from`, `to < from`, 40 дней, `trainer_id=abc` → 400.
- **Готово, когда:**
  - гость видит расписание недели и фильтры работают;
  - у Ивана на двух будущих занятиях отметка «Вы записаны».

## Этап 4. Записи — эндпоинты 11–13 (≈4–5 ч, 27–28.11) — самый сложный, разбираем вместе

- [ ] **Модель.** `repository/booking.go`: `Booking{ID, Session, UserID, UserName, UserPhone *string,
  Status, CreatedAt, CancelledAt *time.Time}`.
  ```go
  type BookingRepository interface {
      Create(ctx context.Context, userID, sessionID int) (Booking, error)
      Cancel(ctx context.Context, userID, bookingID int) (Booking, error)
      ListByUser(ctx context.Context, userID int, scope string, limit int) ([]Booking, int, error) // int — total
  }
  ```
- [ ] **`POST /api/sessions/{id}/bookings`** (`client`). Одна транзакция:
  `tx, err := pool.Begin(ctx)`, сразу `defer tx.Rollback(ctx)`. Проверки в порядке правила 1:
  1. `SELECT starts_at, status, capacity FROM sessions WHERE id=$1 FOR UPDATE`. Нет строки → `ErrNotFound`.
     **Блокировка строки занятия — главное:** второй клиент, который пытается занять последнее место,
     ждёт здесь, пока первый не закончит.
  2. `status <> 'scheduled'` или `starts_at <= now` → `ErrSessionUnavailable`.
  3. Есть своя запись `booked` на это занятие → `ErrAlreadyBooked`.
  4. `count(*)` записей `booked` `>= capacity` → `ErrNoSeats`.
  5. Абонементы, которые покрывают **дату занятия** (дата `starts_at` в поясе клуба):
     `start_date <= d AND end_date >= d … FOR UPDATE`. Нет ни одного → `ErrNoActiveMembership`.
     Среди них нужен один с посещениями (`visits_left IS NULL OR visits_left > 0`), нет такого → `ErrNoVisitsLeft`.
  6. `UPDATE memberships SET visits_left = visits_left - 1 WHERE id=$1 AND visits_left IS NOT NULL`.
  7. `INSERT INTO bookings (session_id, user_id, membership_id) … RETURNING id`.
     Ошибка `23505` на `bookings_one_active_per_user` → `ErrAlreadyBooked` (страховка базы).
  8. `tx.Commit(ctx)`, затем прочитать запись целиком (с `Session`) → `201`.
- [ ] **`POST /api/bookings/{id}/cancel`** (`client`). Транзакция:
  1. запись `WHERE b.id=$1 AND b.user_id=$2 FOR UPDATE` вместе с `starts_at` занятия.
     Нет строки → `ErrNotFound`; чужая запись — тоже 404, будто её нет;
  2. уже `cancelled` → вернуть как есть, `200`;
  3. до начала меньше 2 часов → `ErrCancelTooLate`;
  4. `UPDATE bookings SET status='cancelled', cancelled_at=now()`;
  5. вернуть посещение: `UPDATE memberships SET visits_left = visits_left + 1 WHERE id = <membership_id> AND visits_left IS NOT NULL`.
- [ ] **`GET /api/me/bookings?scope=upcoming|past&limit=`** (`client`):
  - `upcoming` — `ends_at > now`, по возрастанию `starts_at`;
  - `past` — `ends_at <= now`, по убыванию;
  - отменённые записи тоже в списке;
  - `limit` по умолчанию 20, от 1 до 100 (`queryInt` уже есть);
  - `total` — сколько всего без учёта `limit`: отдельный `count(*)` или `count(*) OVER ()`.
- [ ] **Тест на гонку (хорошо смотрится на защите).** Занятие с `capacity = 1`,
  N горутин одновременно записывают разных клиентов. Записаться должен ровно один, остальные получают `no_seats`.
  Нужна тестовая база (как в лабе 8); можно оформить отдельным скриптом.
- **Готово, когда** клиент записывается из расписания и видит запись в «Моих записях».
  После отмены посещение возвращается в абонемент. Ошибки видны на фронте сообщениями.

## Этап 5. Админка — эндпоинты 9–10 (≈2 ч, 28.11)

- [ ] **`POST /api/sessions`** (`admin`), тело `{class_type_id, trainer_id, starts_at, room, capacity}`:
  - **проверки, как в моке:**
    - id ≥ 1;
    - `starts_at` в RFC 3339;
    - `room` непустой, не длиннее 40 символов;
    - `capacity` от 1 до 100;
  - **`ends_at` = `starts_at` + `duration_min` вида занятий.** Вида нет → `ErrBadReference` (400).
    Тренера нет — база вернёт `23503` → тоже `ErrBadReference`;
  - **пересечения проверяет сама база (EXCLUDE).** Ошибка `23P01`:
    - `pgErr.ConstraintName == "sessions_trainer_no_overlap"` → `ErrTrainerBusy`;
    - `"sessions_room_no_overlap"` → `ErrRoomBusy`;
  - ответ `201` Session (через `GetByID`).
- [ ] **`POST /api/sessions/{id}/cancel`** (`admin`). Транзакция по правилу 3:
  1. `UPDATE sessions SET status='cancelled' WHERE id=$1`. 0 строк и занятия нет → 404;
  2. вернуть посещения:
     `UPDATE memberships m SET visits_left = m.visits_left + 1 FROM bookings b WHERE b.session_id=$1 AND b.status='booked' AND m.id=b.membership_id AND m.visits_left IS NOT NULL`;
  3. `UPDATE bookings SET status='cancelled', cancelled_at=now() WHERE session_id=$1 AND status='booked'`;
  4. повторная отмена ничего не меняет и тоже отдаёт `200`.
- **Готово, когда:**
  - админ создаёт занятие;
  - на занятое время получает «Тренер занят» или «Зал занят»;
  - после отмены занятия у записанного клиента запись отменена, а посещение вернулось.

## Этап 6. Завершение кода (≈1 ч)

- [ ] Все 15 маршрутов в `main.go`, убрать комментарий-список «остальные эндпоинты».
- [ ] `gofmt`, `go vet`, `go test ./...` — зелёные. В `web/.env.development` оставить `VITE_USE_MOCKS=false`.
- [ ] Пройти весь сценарий руками:
  1. гость;
  2. регистрация;
  3. покупка абонемента;
  4. запись;
  5. отмена;
  6. админ;
  7. отмена занятия.
- [ ] README: проверить таблицу эндпоинтов. Коммит, push на GitHub.

---

## Отчёт: что осталось

Отчёт: `report/Курсовая_ПП_Жеглов_ПрИ-41.docx`, 27 страниц.

> **Важно.** Пока у ИИ есть доступ к файлам и сборщик (`report/_src`), правки идут в `build.js`.
> Если дальше правишь .docx руками в Word, правь только его. `build.js` больше не запускать,
> иначе ручные правки пропадут.

- [ ] **Раздел 6 «Диаграмма классов»** — по типам из этого плана, лучше сразу после этапа 3.
  Пакеты: `repository`, `handler`, `auth`, `middleware`. Структуры — классы с полями; интерфейсы
  репозиториев — `«interface»`; `UserRepo` и остальные `…Repo` реализуют их (пунктир с треугольником);
  `Handler` зависит от интерфейсов. В Go нет классов, это оговаривается одной фразой в тексте раздела.
- [ ] **Раздел 10 «Демонстрация работы»** — после этапа 5. Скриншоты (Cmd+Shift+4, окно браузера
  около 1280 px). Под каждым подпись «Рис. 10.N – …» по центру, перед ним 1–2 предложения:
  1. Главная страница (гость)
  2. Расписание с фильтрами
  3. Тренеры
  4. Тарифы
  5. Регистрация
  6. Покупка абонемента (модальное окно)
  7. Запись на занятие из расписания
  8. «Мои записи» и отмена записи
  9. Ошибка бизнес-правила (например, «Свободных мест нет» или «отменить нельзя»)
  10. Админ: создание занятия
  11. Админ: конфликт «Тренер занят»
- [ ] **Раздел 2, объём проекта.** Строки кода:
  ```bash
  find . -name '*.go' -not -path './web/*' | xargs wc -l | tail -1                    # Go
  find web/src -name '*.ts' -o -name '*.tsx' | xargs wc -l | tail -1                  # фронт
  wc -l migrations/*.sql | tail -1                                                    # SQL
  ```
- [ ] **Приложение А, листинг.** Ключевые файлы: `cmd/server/main.go`, `internal/auth/jwt.go`,
  `internal/auth/middleware.go`, репозиторий записей (транзакция). Шрифт Courier New 10–12 пт,
  интервал одинарный, без отступа; перед каждым файлом — «Листинг А.N – путь к файлу».
- [ ] **Титульный лист:** номер зачётки вместо жёлтой заглушки.
- [ ] **В конце:**
  - в Word обновить содержание (ПКМ по нему → «Обновить поле» → «Обновить целиком»);
  - проверить, что жёлтых подсказок не осталось;
  - при необходимости сохранить в PDF.

## Подготовка к защите (после этапа 6)

Вопросы, которые вероятно зададут, и где ответ:
- Зачем JWT, если всё равно есть сессии? → отзыв токена через `jti` (`auth/jwt.go`, `middleware.go`).
- Что такое CSRF и почему не хватает `SameSite`? → `middleware/csrf.go`, лаба 10, `csrfdemo`.
- Как не дать двоим занять последнее место? → `SELECT … FOR UPDATE` в транзакции, раздел 9 отчёта.
- Почему пересечения занятий проверяет база, а не Go? → `EXCLUDE USING gist`, `migrations/002`.
- Почему статус абонемента и число записей не хранятся? → считаются из данных и не могут «разойтись» с ними.
- Зачем частичный уникальный индекс на записях? → можно записаться снова после отмены.
- Зачем интерфейсы репозиториев? → хендлеры тестируются с фейками без базы.
- Что такое graceful shutdown? → `main.go`, `signal.NotifyContext`.

## Сроки

| Когда | Георгий | ИИ |
|---|---|---|
| 25.11, вечер | этапы 0–1 | проверка этапа 1 |
| 26.11 (последний день платного тарифа) | этапы 2–3 | проверка, раздел 6, заготовки разделов 10 и приложения А в отчёте |
| 27–28.11 | этапы 4–5 | разбор транзакций, проверка |
| 29.11 | этап 6, скриншоты, объём, листинг | проверка отчёта |
| 30.11 | — | вопросы к защите |
