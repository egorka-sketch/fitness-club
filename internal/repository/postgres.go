package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type UserRepo struct {
	pool *pgxpool.Pool
}

var _ UserRepository = (*UserRepo)(nil)

// Колонки перечислены явно, а не через SELECT *: так порядок полей
// в Scan не сломается, когда в таблицу добавятся новые колонки.
const userColumns = "id, name, email, phone, birth_day, role, password_hash, created_at"

func NewUserRepo(pool *pgxpool.Pool) *UserRepo {
	return &UserRepo{pool: pool}
}

// scanUser читает одну строку в User. Подходит и для QueryRow, и для rows.Next(),
// потому что у обоих есть метод Scan.
func scanUser(row pgx.Row) (User, error) {
	var u User
	var role string
	err := row.Scan(&u.ID, &u.Name, &u.Email, &u.Phone, &u.Birthday, &role, &u.PasswordHash, &u.CreatedAt)
	u.Role = Role(role)
	return u, err
}

func (ur *UserRepo) Create(ctx context.Context, user User) (User, error) {
	u, err := scanUser(ur.pool.QueryRow(ctx,
		"INSERT INTO users (name, email, phone, birth_day, role, password_hash) VALUES ($1, $2, $3, $4, $5, $6) RETURNING "+userColumns,
		user.Name, user.Email, user.Phone, user.Birthday, string(user.Role), user.PasswordHash))
	if err != nil {
		// 23505 — нарушение уникальности: такой email уже есть (как с логином в лабе 9)
		var pgerr *pgconn.PgError
		if errors.As(err, &pgerr) && pgerr.Code == "23505" {
			return User{}, ErrEmailTaken
		}
		return User{}, fmt.Errorf("ошибка создания пользователя: %w", err)
	}
	return u, nil
}

func (ur *UserRepo) GetByID(ctx context.Context, id int) (User, error) {
	u, err := scanUser(ur.pool.QueryRow(ctx, "SELECT "+userColumns+" FROM users WHERE id = $1", id))
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, ErrNotFound
	}
	if err != nil {
		return User{}, fmt.Errorf("ошибка получения пользователя %d: %w", id, err)
	}
	return u, nil
}

func (ur *UserRepo) GetByEmail(ctx context.Context, email string) (User, error) {
	u, err := scanUser(ur.pool.QueryRow(ctx, "SELECT "+userColumns+" FROM users WHERE lower(email) = lower($1)", email))
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, ErrNotFound
	}
	if err != nil {
		return User{}, fmt.Errorf("ошибка поиска пользователя по email: %w", err)
	}
	return u, nil
}

func NewPool(ctx context.Context, dsn string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return nil, fmt.Errorf("ошибка создания пула: %w", err)
	}
	if err = pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("нет соединения с базой: %w", err)
	}
	return pool, nil
}
