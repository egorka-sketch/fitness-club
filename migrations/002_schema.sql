CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE trainers (
    id               SERIAL PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    specialization   VARCHAR(200) NOT NULL,
    bio              TEXT         NOT NULL DEFAULT '',
    experience_years INTEGER      NOT NULL CHECK (experience_years >= 0),
    photo_url        TEXT
);

CREATE TABLE class_types (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(100) NOT NULL UNIQUE,
    description  TEXT         NOT NULL,
    duration_min INTEGER      NOT NULL CHECK (duration_min BETWEEN 15 AND 240),
    intensity    VARCHAR(6)   NOT NULL CHECK (intensity IN ('low', 'medium', 'high')),
    color        VARCHAR(6)   NOT NULL CHECK (color IN ('lime', 'cyan', 'violet', 'orange', 'pink', 'amber'))
);

CREATE TABLE tariffs (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL UNIQUE,
    description   TEXT         NOT NULL,
    duration_days INTEGER      NOT NULL CHECK (duration_days > 0),
    visits_limit  INTEGER      CHECK (visits_limit > 0),
    price         INTEGER      NOT NULL CHECK (price >= 0),
    is_active     BOOLEAN      NOT NULL DEFAULT true
);

CREATE TABLE memberships (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER     NOT NULL REFERENCES users (id),
    tariff_id   INTEGER     NOT NULL REFERENCES tariffs (id),
    start_date  DATE        NOT NULL,
    end_date    DATE        NOT NULL,
    visits_left INTEGER     CHECK (visits_left >= 0),
    price       INTEGER     NOT NULL CHECK (price >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT memberships_dates_check CHECK (end_date >= start_date)
);

CREATE INDEX memberships_user_idx ON memberships (user_id);

CREATE TABLE sessions (
    id            SERIAL PRIMARY KEY,
    class_type_id INTEGER     NOT NULL REFERENCES class_types (id),
    trainer_id    INTEGER     NOT NULL REFERENCES trainers (id),
    starts_at     TIMESTAMPTZ NOT NULL,
    ends_at       TIMESTAMPTZ NOT NULL,
    room          VARCHAR(50) NOT NULL,
    capacity      INTEGER     NOT NULL CHECK (capacity BETWEEN 1 AND 100),
    status        VARCHAR(10) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
    CONSTRAINT sessions_time_check CHECK (ends_at > starts_at),
    CONSTRAINT sessions_trainer_no_overlap
        EXCLUDE USING gist (trainer_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
        WHERE (status = 'scheduled'),
    CONSTRAINT sessions_room_no_overlap
        EXCLUDE USING gist (room WITH =, tstzrange(starts_at, ends_at) WITH &&)
        WHERE (status = 'scheduled')
);

CREATE INDEX sessions_starts_at_idx ON sessions (starts_at);

CREATE TABLE bookings (
    id            SERIAL PRIMARY KEY,
    session_id    INTEGER     NOT NULL REFERENCES sessions (id),
    user_id       INTEGER     NOT NULL REFERENCES users (id),
    membership_id INTEGER     NOT NULL REFERENCES memberships (id),
    status        VARCHAR(10) NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at  TIMESTAMPTZ,
    CONSTRAINT bookings_cancelled_at_check CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);
CREATE UNIQUE INDEX bookings_one_active_per_user
    ON bookings (session_id, user_id)
    WHERE status = 'booked';

CREATE INDEX bookings_user_idx ON bookings (user_id);
