package repository

import (
	"context"
	"errors"
	"time"
)

type Role string

const (
	RoleClient Role = "client"
	RoleAdmin  Role = "admin"
)

type User struct {
	ID           int
	Name         string
	Email        string
	Phone        *string
	Birthday     time.Time
	Role         Role
	PasswordHash string
	CreatedAt    time.Time
}

var (
	ErrNotFound   = errors.New("не найдено")
	ErrEmailTaken = errors.New("email уже зарегистрирован")
)

type UserRepository interface {
	Create(ctx context.Context, user User) (User, error)
	GetByID(ctx context.Context, id int) (User, error)
	GetByEmail(ctx context.Context, email string) (User, error)
}
