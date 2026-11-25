package repository

import (
	"context"
	"errors"
	"time"
)

// Role — роль пользователя. Тренеры — отдельный справочник, войти под тренером нельзя.
type Role string

const (
	RoleClient Role = "client"
	RoleAdmin  Role = "admin"
)

type User struct {
	ID           int
	Name         string
	Email        string  // всегда в нижнем регистре
	Phone        *string // nil — телефон не указан
	Birthday     time.Time
	Role         Role
	PasswordHash string // bcrypt-хэш, наружу не отдаётся
	CreatedAt    time.Time
}

var (
	ErrNotFound   = errors.New("не найдено")
	ErrEmailTaken = errors.New("email уже зарегистрирован")
)

// UserRepository — в лабе 9 это был AccountRepo (таблица accounts).
// В курсовой логин — это email, а аккаунт и профиль хранятся в одной таблице users.
type UserRepository interface {
	Create(ctx context.Context, user User) (User, error)
	GetByID(ctx context.Context, id int) (User, error)
	GetByEmail(ctx context.Context, email string) (User, error)
}
