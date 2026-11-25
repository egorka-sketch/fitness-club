-- Демо-данные: те же тренеры, направления и тарифы, что в моках фронта (web/src/mocks/seed.ts).
-- Справочники заполняются только здесь: эндпоинтов для их изменения нет (api.md, правило 6).
--
-- Расписание строится от даты создания базы: две недели назад и примерно десять недель вперёд.
-- Перед показом на защите базу стоит пересоздать, чтобы расписание было свежим:
--   docker compose down -v && docker compose up -d

-- random() с фиксированным зерном: при каждом пересоздании базы получаются одни и те же данные
SELECT setseed(0.2026);

-- ---------- Справочники (id заданы явно, чтобы на них ссылаться ниже) ----------

INSERT INTO trainers (id, name, specialization, bio, experience_years) VALUES
    (1, 'Тренеров Пётр', 'Функциональный тренинг, бокс',
        'Кандидат в мастера спорта по боксу. Ставлю технику и слежу, чтобы нагрузка росла постепенно.', 8),
    (2, 'Соколова Марина', 'Йога, стретчинг',
        'Преподаю хатха-йогу и мягкую растяжку. Много внимания уделяю дыханию и безопасной технике.', 6),
    (3, 'Ахметов Руслан', 'Сайкл, функциональный тренинг',
        'В прошлом велогонщик. Собираю интервальные программы для выносливости и сильных ног.', 5),
    (4, 'Белова Екатерина', 'Пилатес, стретчинг',
        'Сертифицированный инструктор пилатеса. Помогаю вернуть осанку и укрепить спину.', 9),
    (5, 'Громов Дмитрий', 'Бокс, сайкл',
        'Мастер спорта по боксу, раньше вёл детскую секцию. Объясняю просто и по шагам.', 11);

INSERT INTO class_types (id, name, description, duration_min, intensity, color) VALUES
    (1, 'Функциональный тренинг', 'Круговая тренировка на всё тело с собственным весом и свободными весами.', 60, 'high', 'lime'),
    (2, 'Бокс', 'Техника ударов, работа на мешках и в парах. Перчатки и бинты выдаём в зале.', 60, 'high', 'orange'),
    (3, 'Сайкл', 'Интервальная велотренировка под музыку: держит пульс высоко и тренирует выносливость.', 45, 'high', 'amber'),
    (4, 'Пилатес', 'Плавные упражнения на мышцы кора и осанку. Подходит после перерыва в тренировках.', 55, 'medium', 'pink'),
    (5, 'Йога', 'Хатха-йога в спокойном темпе: дыхание, баланс и гибкость.', 75, 'low', 'violet'),
    (6, 'Стретчинг', 'Растяжка всех групп мышц. Снимает зажимы после силовых и сидячей работы.', 50, 'low', 'cyan');

INSERT INTO tariffs (id, name, description, duration_days, visits_limit, price, is_active) VALUES
    (1, 'Пробный', 'Одно занятие, чтобы познакомиться с клубом', 7, 1, 500, true),
    (2, 'Старт', '8 групповых занятий в течение месяца', 30, 8, 2900, true),
    (3, 'Стандарт', '12 групповых занятий в течение месяца', 30, 12, 3500, true),
    (4, 'Безлимит', 'Любые групповые занятия без ограничений', 30, NULL, 5900, true),
    (5, 'Утренний', '8 занятий до 12:00. Тариф закрыт для продажи', 30, 8, 2400, false);

-- после явных id сдвигаем счётчики SERIAL, иначе следующая вставка получит id = 1
SELECT setval(pg_get_serial_sequence('trainers', 'id'), (SELECT max(id) FROM trainers));
SELECT setval(pg_get_serial_sequence('class_types', 'id'), (SELECT max(id) FROM class_types));
SELECT setval(pg_get_serial_sequence('tariffs', 'id'), (SELECT max(id) FROM tariffs));

-- ---------- Расписание: недельный шаблон × даты ----------

-- «сегодня» и понедельник текущей недели — по часовому поясу клуба
CREATE TEMP TABLE club_day AS
SELECT (now() AT TIME ZONE 'Europe/Samara')::date AS today,
       date_trunc('week', now() AT TIME ZONE 'Europe/Samara')::date AS week_start;

-- день недели (1 — понедельник), время начала, вид занятий, тренер
CREATE TEMP TABLE week_template (dow int, t time, class_type_id int, trainer_id int);
INSERT INTO week_template VALUES
    (1, '07:00', 3, 3), (1, '09:00', 4, 4), (1, '12:00', 1, 1), (1, '18:00', 5, 2),
    (1, '19:30', 1, 1), (1, '19:30', 6, 4), (1, '21:00', 2, 5),
    (2, '07:00', 1, 3), (2, '09:00', 5, 2), (2, '12:00', 3, 5), (2, '18:00', 2, 1),
    (2, '19:30', 3, 3), (2, '19:30', 4, 4), (2, '21:00', 6, 2),
    (3, '07:00', 3, 5), (3, '09:00', 6, 4), (3, '12:00', 2, 1), (3, '18:00', 4, 4),
    (3, '19:30', 1, 1), (3, '19:30', 5, 2), (3, '21:00', 3, 3),
    (4, '07:00', 1, 1), (4, '09:00', 4, 4), (4, '12:00', 5, 2), (4, '18:00', 3, 3),
    (4, '19:30', 2, 5), (4, '19:30', 6, 2), (4, '21:00', 1, 3),
    (5, '07:00', 3, 3), (5, '09:00', 5, 2), (5, '12:00', 1, 3), (5, '18:00', 2, 5),
    (5, '19:30', 1, 1), (5, '19:30', 4, 4), (5, '21:00', 6, 4),
    (6, '07:00', 5, 2), (6, '09:00', 1, 1), (6, '12:00', 2, 5), (6, '18:00', 6, 4),
    (6, '19:30', 3, 5), (6, '21:00', 4, 4),
    (7, '07:00', 6, 2), (7, '09:00', 3, 3), (7, '12:00', 4, 4), (7, '18:00', 1, 3),
    (7, '19:30', 5, 2), (7, '21:00', 2, 1);

-- зал и вместимость зависят от вида занятий
CREATE TEMP TABLE room_of (class_type_id int, room text, capacity int);
INSERT INTO room_of VALUES
    (1, 'Зал 1', 18), (2, 'Зал 1', 12), (3, 'Зал 2', 15),
    (4, 'Студия', 12), (5, 'Студия', 14), (6, 'Студия', 10);

INSERT INTO sessions (class_type_id, trainer_id, starts_at, ends_at, room, capacity)
SELECT w.class_type_id,
       w.trainer_id,
       (d::date + w.t) AT TIME ZONE 'Europe/Samara',   -- местное время клуба → момент времени
       (d::date + w.t) AT TIME ZONE 'Europe/Samara' + make_interval(mins => ct.duration_min),
       r.room,
       r.capacity
FROM club_day c
CROSS JOIN generate_series(c.week_start - 14, c.week_start + 69, interval '1 day') AS d
JOIN week_template w ON w.dow = extract(isodow FROM d)
JOIN class_types ct ON ct.id = w.class_type_id
JOIN room_of r ON r.class_type_id = w.class_type_id
ORDER BY 3;

-- одно отменённое занятие послезавтра утром, чтобы было видно, как фронт показывает отмену
UPDATE sessions SET status = 'cancelled'
WHERE (starts_at AT TIME ZONE 'Europe/Samara')::date = (SELECT today + 2 FROM club_day)
  AND (starts_at AT TIME ZONE 'Europe/Samara')::time = '07:00';

-- ---------- Клиенты ----------

-- 30 клиентов с паролем impulse123 (тот же хэш, что у демо-аккаунтов в 001_users.sql)
INSERT INTO users (name, email, phone, birth_day, role, password_hash, created_at)
SELECT CASE WHEN i <= 15 THEN last_names[i] || ' ' || male[i]
            ELSE last_names[i - 15] || 'а ' || female[i - 15] END,
       'client' || lpad(i::text, 2, '0') || '@impulse.ru',
       '+79' || lpad((floor(random() * 1e9))::bigint::text, 9, '0'),
       date '1975-01-01' + floor(random() * 11000)::int,
       'client',
       '$2a$10$fo71VWtHzpCMlP3txYMwne4csjOy4SWpT67b17GGcF9NZocqG8bmG',
       now() - make_interval(days => 20 + floor(random() * 300)::int)
FROM generate_series(1, 30) AS i,
     (SELECT ARRAY['Иванов','Смирнов','Кузнецов','Попов','Васильев','Петров','Морозов','Михайлов',
                   'Новиков','Фёдоров','Соколов','Волков','Алексеев','Лебедев','Семёнов'] AS last_names,
             ARRAY['Алексей','Дмитрий','Сергей','Андрей','Максим','Артём','Илья','Никита',
                   'Михаил','Егор','Кирилл','Роман','Павел','Олег','Антон'] AS male,
             ARRAY['Анна','Мария','Елена','Ольга','Наталья','Татьяна','Ирина','Екатерина',
                   'Дарья','Алина','Полина','Виктория','Юлия','Ксения','Светлана'] AS female) AS names;

-- у каждого из них безлимит, который начался две недели назад
INSERT INTO memberships (user_id, tariff_id, start_date, end_date, visits_left, price, created_at)
SELECT u.id, 4, c.today - 14, c.today - 14 + 29, NULL, 5900,
       ((c.today - 14) + time '10:00') AT TIME ZONE 'Europe/Samara'
FROM users u, club_day c
WHERE u.email LIKE 'client__@impulse.ru';

-- у демо-клиента «Стандарт» на 12 посещений, куплен 10 дней назад; остаток пересчитаем ниже
INSERT INTO memberships (user_id, tariff_id, start_date, end_date, visits_left, price, created_at)
SELECT u.id, 3, c.today - 10, c.today - 10 + 29, 12, 3500,
       ((c.today - 10) + time '18:40') AT TIME ZONE 'Europe/Samara'
FROM users u, club_day c
WHERE u.email = 'client@impulse.ru';

-- ---------- Записи демо-клиента ----------

CREATE TEMP TABLE ivan AS
SELECT u.id AS user_id, m.id AS membership_id
FROM users u JOIN memberships m ON m.user_id = u.id
WHERE u.email = 'client@impulse.ru';

-- три прошедших функциональных тренинга (на фронте они показываются как «Посещено»)
INSERT INTO bookings (session_id, user_id, membership_id, created_at)
SELECT s.id, i.user_id, i.membership_id, s.starts_at - interval '2 days'
FROM ivan i, club_day c, LATERAL (
    SELECT id, starts_at FROM sessions
    WHERE class_type_id = 1 AND status = 'scheduled'
      AND starts_at >= (c.today - 9) AT TIME ZONE 'Europe/Samara'
      AND starts_at < now()
    ORDER BY starts_at DESC LIMIT 3) s;

-- одна отменённая запись в истории (посещение за неё не списано)
INSERT INTO bookings (session_id, user_id, membership_id, status, created_at, cancelled_at)
SELECT s.id, i.user_id, i.membership_id, 'cancelled', s.starts_at - interval '3 days', s.starts_at - interval '1 day'
FROM ivan i, club_day c, LATERAL (
    SELECT id, starts_at FROM sessions
    WHERE class_type_id = 5 AND status = 'scheduled'
      AND starts_at >= (c.today - 9) AT TIME ZONE 'Europe/Samara'
      AND starts_at < now()
    ORDER BY starts_at LIMIT 1) s;

-- две предстоящие: ближайший функциональный тренинг и ближайшая йога начиная с завтра
INSERT INTO bookings (session_id, user_id, membership_id, created_at)
SELECT s.id, i.user_id, i.membership_id, now() - interval '1 hour'
FROM ivan i, club_day c, LATERAL (
    (SELECT id FROM sessions
     WHERE class_type_id = 1 AND status = 'scheduled'
       AND starts_at >= (c.today + 1) AT TIME ZONE 'Europe/Samara'
     ORDER BY starts_at LIMIT 1)
    UNION ALL
    (SELECT id FROM sessions
     WHERE class_type_id = 5 AND status = 'scheduled'
       AND starts_at >= (c.today + 1) AT TIME ZONE 'Europe/Samara'
     ORDER BY starts_at LIMIT 1)) s;

-- остаток посещений = лимит тарифа минус активные записи (правило 1: списание при записи)
UPDATE memberships m
SET visits_left = 12 - (SELECT count(*) FROM bookings b WHERE b.membership_id = m.id AND b.status = 'booked')
WHERE m.id = (SELECT membership_id FROM ivan);

-- ---------- Записи остальных клиентов ----------

-- Занятия в пределах их абонемента заполняем случайно: ближайшая неделя — плотнее,
-- дальше — реже; примерно каждое восьмое занятие заполнено полностью («Мест нет»).
-- Мест никогда не больше вместимости: учитываем уже существующие записи демо-клиента.
CREATE TEMP TABLE fill AS
SELECT s.id, s.starts_at,
       least(s.capacity - (SELECT count(*) FROM bookings b WHERE b.session_id = s.id AND b.status = 'booked'),
             CASE
                 WHEN s.starts_at > (c.today + 7) AT TIME ZONE 'Europe/Samara'
                     THEN floor(s.capacity * random() * 0.4)
                 WHEN random() < 0.12 THEN s.capacity
                 ELSE floor(s.capacity * (0.3 + random() * 0.55))
             END)::int AS k
FROM sessions s, club_day c
WHERE s.status = 'scheduled'
  AND s.starts_at >= (c.today - 14) AT TIME ZONE 'Europe/Samara'
  AND s.starts_at <  (c.today + 16) AT TIME ZONE 'Europe/Samara';

INSERT INTO bookings (session_id, user_id, membership_id, created_at)
SELECT f.id, p.user_id, p.membership_id, f.starts_at - make_interval(hours => 6 + floor(random() * 120)::int)
FROM fill f
CROSS JOIN LATERAL (
    SELECT m.user_id, m.id AS membership_id
    FROM memberships m JOIN users u ON u.id = m.user_id
    WHERE u.email LIKE 'client__@impulse.ru'
    ORDER BY random()
    LIMIT f.k) p;
