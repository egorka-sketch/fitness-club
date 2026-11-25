package handler

import (
	"net/mail"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/egorka-sketch/fitness-club/internal/repository"
)

const (
	maxNameLen     = 100
	minPasswordLen = 8
	maxPasswordLen = 72
)

var phoneRe = regexp.MustCompile(`^\+7\d{10}$`)

type UserResponse struct {
	ID        int     `json:"id"`
	Name      string  `json:"name"`
	Email     string  `json:"email"`
	Phone     *string `json:"phone"`
	Birthday  string  `json:"birth_day"`
	Role      string  `json:"role"`
	CreatedAt string  `json:"created_at"`
}

type RegisterRequest struct {
	Name     string  `json:"name"`
	Email    string  `json:"email"`
	Phone    *string `json:"phone"`
	Birthday string  `json:"birth_day"`
	Password string  `json:"password"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func toUserResp(u repository.User) UserResponse {
	return UserResponse{
		ID:        u.ID,
		Name:      u.Name,
		Email:     u.Email,
		Phone:     u.Phone,
		Birthday:  u.Birthday.Format("2006-01-02"),
		Role:      string(u.Role),
		CreatedAt: u.CreatedAt.In(clubTZ).Format(time.RFC3339),
	}
}

func validateRegister(req RegisterRequest) (repository.User, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" {
		return repository.User{}, ValErrors{Msg: "имя не может быть пустым"}
	}
	if utf8.RuneCountInString(name) > maxNameLen {
		return repository.User{}, ValErrors{Msg: "имя не может быть длиннее 100 символов"}
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email || len(email) > 254 {
		return repository.User{}, ValErrors{Msg: "некорректный email"}
	}

	var phone *string
	if req.Phone != nil && strings.TrimSpace(*req.Phone) != "" {
		p := strings.TrimSpace(*req.Phone)
		if !phoneRe.MatchString(p) {
			return repository.User{}, ValErrors{Msg: "телефон должен быть в формате +7XXXXXXXXXX"}
		}
		phone = &p
	}

	birthday, err := time.Parse("2006-01-02", req.Birthday)
	if err != nil {
		return repository.User{}, ValErrors{Msg: "дата рождения должна быть в формате ГГГГ-ММ-ДД"}
	}
	today := time.Now().In(clubTZ).Format("2006-01-02")
	if req.Birthday > today {
		return repository.User{}, ValErrors{Msg: "дата рождения не может быть в будущем"}
	}
	if birthday.Before(time.Date(1900, 1, 1, 0, 0, 0, 0, time.UTC)) {
		return repository.User{}, ValErrors{Msg: "дата не может быть раньше начала 1900 года"}
	}

	if utf8.RuneCountInString(req.Password) < minPasswordLen {
		return repository.User{}, ValErrors{Msg: "пароль должен быть не короче 8 символов"}
	}
	if len(req.Password) > maxPasswordLen {
		return repository.User{}, ValErrors{Msg: "слишком длинный пароль"}
	}

	return repository.User{
		Name:     name,
		Email:    email,
		Phone:    phone,
		Birthday: birthday,
		Role:     repository.RoleClient,
	}, nil
}
