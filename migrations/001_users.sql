CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(254) NOT NULL,
    phone         VARCHAR(12),
    birth_day     DATE         NOT NULL,
    role          VARCHAR(10)  NOT NULL DEFAULT 'client'
                  CHECK (role IN ('client', 'admin')),
    password_hash TEXT         NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));

INSERT INTO users (name, email, phone, birth_day, role, password_hash) VALUES
    ('Макарова Анна Викторовна', 'admin@impulse.ru', '+79270000001', '1988-04-12', 'admin',
     '$2a$10$fo71VWtHzpCMlP3txYMwne4csjOy4SWpT67b17GGcF9NZocqG8bmG'),
    ('Клиентов Иван Сергеевич', 'client@impulse.ru', '+79171234567', '2001-03-15', 'client',
     '$2a$10$fo71VWtHzpCMlP3txYMwne4csjOy4SWpT67b17GGcF9NZocqG8bmG')
ON CONFLICT DO NOTHING;
