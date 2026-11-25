package handler

import (
	"strings"
	"testing"

	"github.com/egorka-sketch/fitness-club/internal/repository"
)

func strPtr(s string) *string { return &s }

func validRegister() RegisterRequest {
	return RegisterRequest{
		Name:     "Клиентов Иван",
		Email:    "ivan@mail.ru",
		Phone:    strPtr("+79171234567"),
		Birthday: "2001-03-15",
		Password: "impulse123",
	}
}

func TestValidateRegister(t *testing.T) {
	tests := []struct {
		name    string
		change  func(r *RegisterRequest)
		wantErr bool
	}{
		{"всё верно", func(r *RegisterRequest) {}, false},
		{"без телефона", func(r *RegisterRequest) { r.Phone = nil }, false},
		{"пустой телефон", func(r *RegisterRequest) { r.Phone = strPtr("") }, false},
		{"пустое имя", func(r *RegisterRequest) { r.Name = "   " }, true},
		{"имя ровно 100 символов", func(r *RegisterRequest) { r.Name = strings.Repeat("я", 100) }, false},
		{"имя из 101 символа", func(r *RegisterRequest) { r.Name = strings.Repeat("я", 101) }, true},
		{"email без @", func(r *RegisterRequest) { r.Email = "ivan.mail.ru" }, true},
		{"email с именем", func(r *RegisterRequest) { r.Email = "Иван <ivan@mail.ru>" }, true},
		{"телефон без +7", func(r *RegisterRequest) { r.Phone = strPtr("89171234567") }, true},
		{"короткий телефон", func(r *RegisterRequest) { r.Phone = strPtr("+7917123") }, true},
		{"неверный формат даты", func(r *RegisterRequest) { r.Birthday = "15.03.2001" }, true},
		{"дата в будущем", func(r *RegisterRequest) { r.Birthday = "2999-01-01" }, true},
		{"ровно 1900-01-01", func(r *RegisterRequest) { r.Birthday = "1900-01-01" }, false},
		{"1899-12-31", func(r *RegisterRequest) { r.Birthday = "1899-12-31" }, true},
		{"пароль 7 символов", func(r *RegisterRequest) { r.Password = "1234567" }, true},
		{"пароль 8 символов", func(r *RegisterRequest) { r.Password = "12345678" }, false},
		{"пароль длиннее 72 байт", func(r *RegisterRequest) { r.Password = strings.Repeat("a", 73) }, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := validRegister()
			tt.change(&req)
			_, err := validateRegister(req)
			if (err != nil) != tt.wantErr {
				t.Fatalf("ошибка = %v, ожидали ошибку: %v", err, tt.wantErr)
			}
		})
	}
}

func TestValidateRegisterNormalizes(t *testing.T) {
	req := validRegister()
	req.Name = "  Клиентов Иван  "
	req.Email = "  Ivan@Mail.RU "
	u, err := validateRegister(req)
	if err != nil {
		t.Fatal(err)
	}
	if u.Name != "Клиентов Иван" || u.Email != "ivan@mail.ru" {
		t.Errorf("имя %q, email %q — ожидали без пробелов и email в нижнем регистре", u.Name, u.Email)
	}
	if u.Role != repository.RoleClient {
		t.Errorf("роль %q, регистрация всегда создаёт клиента", u.Role)
	}
}
