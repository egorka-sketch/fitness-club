-- Схема базы фитнес-клуба «Импульс» (поля — по docs/api.md, раздел 6).
-- Таблица users создана в 001_users.sql.
--
-- Общие решения:
--   * id — SERIAL, как в users;
--   * деньги — INTEGER в целых рублях (так в контракте), без копеек и ошибок округления;
--   * даты абонемента — DATE, время занятий и created_at — TIMESTAMPTZ:
--     момент времени хранится однозначно, а в ответах сервер переводит его в пояс клуба (+04:00);
--   * статусы и перечисления — VARCHAR + CHECK, как role в users;
--   * ON DELETE не указан, то есть по умолчанию NO ACTION: строку, на которую кто-то ссылается,
--     удалить нельзя. Удаления через API нет, и терять историю записей и абонементов незачем.

-- Нужно для EXCLUDE-ограничений ниже: позволяет в одном GiST-индексе
-- сравнивать и обычные числа (trainer_id =), и диапазоны времени (&&).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------- Справочники ----------

-- Тренеры — справочник, а не пользователи: войти в систему под тренером нельзя.
CREATE TABLE trainers (
    id               SERIAL PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    specialization   VARCHAR(200) NOT NULL,
    bio              TEXT         NOT NULL DEFAULT '',
    experience_years INTEGER      NOT NULL CHECK (experience_years >= 0),
    photo_url        TEXT                       -- NULL: фронт рисует аватар с инициалами
);

-- Виды занятий (направления).
CREATE TABLE class_types (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(100) NOT NULL UNIQUE,
    description  TEXT         NOT NULL,
    duration_min INTEGER      NOT NULL CHECK (duration_min BETWEEN 15 AND 240),
    intensity    VARCHAR(6)   NOT NULL CHECK (intensity IN ('low', 'medium', 'high')),
    -- ключ палитры фронта, а не hex: конкретные цвета задаёт дизайн-система
    color        VARCHAR(6)   NOT NULL CHECK (color IN ('lime', 'cyan', 'violet', 'orange', 'pink', 'amber'))
);

-- Тарифы.
CREATE TABLE tariffs (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL UNIQUE,
    description   TEXT         NOT NULL,
    duration_days INTEGER      NOT NULL CHECK (duration_days > 0),
    visits_limit  INTEGER      CHECK (visits_limit > 0),   -- NULL — безлимит
    price         INTEGER      NOT NULL CHECK (price >= 0),
    is_active     BOOLEAN      NOT NULL DEFAULT true          -- false — тариф больше не продаётся
);

-- ---------- Абонементы ----------

-- Статус абонемента (active / used_up / expired) не хранится: сервер вычисляет его
-- из end_date и visits_left, поэтому он не может «разойтись» с данными.
CREATE TABLE memberships (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER     NOT NULL REFERENCES users (id),
    tariff_id   INTEGER     NOT NULL REFERENCES tariffs (id),
    start_date  DATE        NOT NULL,
    end_date    DATE        NOT NULL,
    -- NULL — безлимит. CHECK с NULL даёт «неизвестно» и поэтому не нарушается:
    -- ограничение пропускает NULL и запрещает только отрицательные числа.
    visits_left INTEGER     CHECK (visits_left >= 0),
    -- цена на момент покупки: тариф потом может подорожать, а сумма покупки не должна меняться
    price       INTEGER     NOT NULL CHECK (price >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT memberships_dates_check CHECK (end_date >= start_date)
);

CREATE INDEX memberships_user_idx ON memberships (user_id);

-- ---------- Расписание ----------

CREATE TABLE sessions (
    id            SERIAL PRIMARY KEY,
    class_type_id INTEGER     NOT NULL REFERENCES class_types (id),
    trainer_id    INTEGER     NOT NULL REFERENCES trainers (id),
    starts_at     TIMESTAMPTZ NOT NULL,
    -- ends_at хранится, а не вычисляется при каждом запросе:
    --   1) проверка пересечений — простое сравнение диапазонов;
    --   2) если у вида занятий поменяют длительность, уже созданные занятия не сдвинутся.
    ends_at       TIMESTAMPTZ NOT NULL,
    room          VARCHAR(50) NOT NULL,
    capacity      INTEGER     NOT NULL CHECK (capacity BETWEEN 1 AND 100),
    status        VARCHAR(10) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
    CONSTRAINT sessions_time_check CHECK (ends_at > starts_at),

    -- Правило 4 из api.md прямо в базе: у тренера и в зале не может быть двух
    -- пересекающихся по времени занятий. tstzrange(starts_at, ends_at) — полуинтервал [начало, конец),
    -- поэтому занятие 18:00–19:00 и следующее с 19:00 не конфликтуют. Отменённые занятия не мешают.
    -- При нарушении PostgreSQL возвращает ошибку 23P01 с именем ограничения —
    -- по имени сервер понимает, что ответить: trainer_busy или room_busy.
    CONSTRAINT sessions_trainer_no_overlap
        EXCLUDE USING gist (trainer_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
        WHERE (status = 'scheduled'),
    CONSTRAINT sessions_room_no_overlap
        EXCLUDE USING gist (room WITH =, tstzrange(starts_at, ends_at) WITH &&)
        WHERE (status = 'scheduled')
);

-- GET /api/sessions?from&to ищет занятия по диапазону starts_at
CREATE INDEX sessions_starts_at_idx ON sessions (starts_at);

-- ---------- Записи на занятия ----------

-- booked_count не хранится: это COUNT(*) записей со статусом booked.
-- Подсчёт безопасен, потому что запись на занятие делается в транзакции
-- с блокировкой строки занятия (SELECT ... FOR UPDATE), см. правило 1 и раздел 9 отчёта.
CREATE TABLE bookings (
    id            SERIAL PRIMARY KEY,
    session_id    INTEGER     NOT NULL REFERENCES sessions (id),
    user_id       INTEGER     NOT NULL REFERENCES users (id),
    -- с какого абонемента списано посещение: при отмене его надо вернуть именно туда
    membership_id INTEGER     NOT NULL REFERENCES memberships (id),
    status        VARCHAR(10) NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at  TIMESTAMPTZ,
    -- время отмены есть ровно у отменённых записей
    CONSTRAINT bookings_cancelled_at_check CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

-- Частичный уникальный индекс: у клиента может быть только одна АКТИВНАЯ запись на занятие.
-- Обычный UNIQUE (session_id, user_id) не дал бы записаться снова после отмены,
-- ведь отменённая запись остаётся в таблице. При нарушении — ошибка 23505 (already_booked).
-- Первый столбец индекса — session_id, поэтому он же ускоряет подсчёт мест на занятии.
CREATE UNIQUE INDEX bookings_one_active_per_user
    ON bookings (session_id, user_id)
    WHERE status = 'booked';

-- «Мои записи»: GET /api/me/bookings
CREATE INDEX bookings_user_idx ON bookings (user_id);
