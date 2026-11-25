package handler

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"

	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
)

// fakeUsers — репозиторий в памяти вместо PostgreSQL, как fakeRepo в лабе 8
type fakeUsers struct {
	mu    sync.Mutex
	users []repository.User
}

var _ repository.UserRepository = (*fakeUsers)(nil)

func (f *fakeUsers) Create(ctx context.Context, u repository.User) (repository.User, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.users {
		if x.Email == u.Email {
			return repository.User{}, repository.ErrEmailTaken
		}
	}
	u.ID = len(f.users) + 1
	u.CreatedAt = time.Now()
	f.users = append(f.users, u)
	return u, nil
}
func (f *fakeUsers) GetByID(ctx context.Context, id int) (repository.User, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.users {
		if x.ID == id {
			return x, nil
		}
	}
	return repository.User{}, repository.ErrNotFound
}
func (f *fakeUsers) GetByEmail(ctx context.Context, email string) (repository.User, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.users {
		if x.Email == strings.ToLower(email) {
			return x, nil
		}
	}
	return repository.User{}, repository.ErrNotFound
}

var testSecret = []byte("test-secret-test-secret-test-sec")

// newTestServer собирает те же маршруты авторизации, что и main.go
func newTestServer(users *fakeUsers) http.Handler {
	jm := auth.NewJWTManager(testSecret, auth.SessionTTL)
	store := auth.NewSessionStore()
	h := NewHandler(users, store, jm)
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/auth/register", h.Register)
	mux.HandleFunc("POST /api/auth/login", h.Login)
	mux.HandleFunc("POST /api/auth/logout", auth.Optional(jm, store, h.Logout))
	mux.HandleFunc("GET /api/auth/me", auth.RequireAuth(jm, store, h.Me))
	return mux
}

func withAdmin(t *testing.T) *fakeUsers {
	t.Helper()
	hash, err := bcrypt.GenerateFromPassword([]byte("impulse123"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	return &fakeUsers{users: []repository.User{{
		ID: 1, Name: "Админова Анна", Email: "admin@impulse.ru", Role: repository.RoleAdmin,
		Birthday: time.Date(1988, 4, 12, 0, 0, 0, 0, time.UTC), PasswordHash: string(hash), CreatedAt: time.Now(),
	}}}
}

func do(srv http.Handler, method, path, body string, cookie *http.Cookie) *httptest.ResponseRecorder {
	var req *http.Request
	if body == "" {
		req = httptest.NewRequest(method, path, nil)
	} else {
		req = httptest.NewRequest(method, path, strings.NewReader(body))
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	return rec
}

func sessionCookie(rec *httptest.ResponseRecorder) *http.Cookie {
	for _, c := range rec.Result().Cookies() {
		if c.Name == auth.CookieName {
			return c
		}
	}
	return nil
}

func errorCode(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var body struct{ Error, Code string }
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("ответ с ошибкой не JSON: %v", err)
	}
	return body.Code
}

const regBody = `{"name":"Клиентов Иван","email":"Ivan@Mail.ru","phone":"+79171234567","birth_day":"2001-03-15","password":"impulse123"}`

func TestRegister(t *testing.T) {
	srv := newTestServer(&fakeUsers{})

	rec := do(srv, http.MethodPost, "/api/auth/register", regBody, nil)
	if rec.Code != http.StatusCreated {
		t.Fatalf("статус = %d, ожидали 201; тело: %s", rec.Code, rec.Body.String())
	}
	c := sessionCookie(rec)
	if c == nil || !c.HttpOnly || c.Value == "" {
		t.Fatalf("нет httpOnly-cookie %s: %+v", auth.CookieName, c)
	}
	var u UserResponse
	if err := json.NewDecoder(rec.Body).Decode(&u); err != nil {
		t.Fatal(err)
	}
	if u.Email != "ivan@mail.ru" || u.Role != "client" || u.Phone == nil {
		t.Errorf("пользователь в ответе: %+v", u)
	}
	if strings.Contains(rec.Body.String(), "password") {
		t.Error("в ответе не должно быть пароля или хэша")
	}

	// тот же email ещё раз, в другом регистре
	rec = do(srv, http.MethodPost, "/api/auth/register", strings.Replace(regBody, "Ivan@Mail.ru", "IVAN@mail.ru", 1), nil)
	if rec.Code != http.StatusConflict || errorCode(t, rec) != "email_taken" {
		t.Fatalf("повторная регистрация: статус %d, ожидали 409 email_taken", rec.Code)
	}
}

func TestRegisterValidation(t *testing.T) {
	srv := newTestServer(&fakeUsers{})
	for name, body := range map[string]string{
		"кривой json":     `{"name":`,
		"короткий пароль": strings.Replace(regBody, "impulse123", "1234", 1),
		"дата в будущем":  strings.Replace(regBody, "2001-03-15", "2999-01-01", 1),
		"плохой телефон":  strings.Replace(regBody, "+79171234567", "123", 1),
		"плохой email":    strings.Replace(regBody, "Ivan@Mail.ru", "ivan", 1),
	} {
		t.Run(name, func(t *testing.T) {
			rec := do(srv, http.MethodPost, "/api/auth/register", body, nil)
			if rec.Code != http.StatusBadRequest || errorCode(t, rec) != "validation_error" {
				t.Fatalf("статус %d, ожидали 400 validation_error", rec.Code)
			}
			if sessionCookie(rec) != nil {
				t.Error("при ошибке cookie ставиться не должна")
			}
		})
	}
}

func TestLogin(t *testing.T) {
	srv := newTestServer(withAdmin(t))
	tests := []struct {
		name       string
		body       string
		wantStatus int
		wantCode   string
	}{
		{"верный пароль", `{"email":"admin@impulse.ru","password":"impulse123"}`, http.StatusOK, ""},
		{"email в другом регистре", `{"email":" Admin@Impulse.RU ","password":"impulse123"}`, http.StatusOK, ""},
		{"неверный пароль", `{"email":"admin@impulse.ru","password":"wrong-pass"}`, http.StatusUnauthorized, "invalid_credentials"},
		{"нет такого email", `{"email":"nobody@impulse.ru","password":"impulse123"}`, http.StatusUnauthorized, "invalid_credentials"},
		{"кривой json", `{"email":`, http.StatusBadRequest, "validation_error"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := do(srv, http.MethodPost, "/api/auth/login", tt.body, nil)
			if rec.Code != tt.wantStatus {
				t.Fatalf("статус = %d, ожидали %d; тело: %s", rec.Code, tt.wantStatus, rec.Body.String())
			}
			if tt.wantCode != "" && errorCode(t, rec) != tt.wantCode {
				t.Errorf("ожидали код %s", tt.wantCode)
			}
			if (sessionCookie(rec) != nil) != (tt.wantStatus == http.StatusOK) {
				t.Errorf("cookie должна ставиться только при успешном входе")
			}
		})
	}
}

func TestMeAndLogout(t *testing.T) {
	srv := newTestServer(withAdmin(t))

	if rec := do(srv, http.MethodGet, "/api/auth/me", "", nil); rec.Code != http.StatusUnauthorized || errorCode(t, rec) != "unauthorized" {
		t.Fatalf("гость: статус %d, ожидали 401 unauthorized", rec.Code)
	}
	fake := &http.Cookie{Name: auth.CookieName, Value: "not-a-real-token"}
	if rec := do(srv, http.MethodGet, "/api/auth/me", "", fake); rec.Code != http.StatusUnauthorized {
		t.Fatalf("выдуманный токен: статус %d, ожидали 401", rec.Code)
	}
	// Правильно подписанный JWT, но сессии с таким jti сервер не создавал
	forged, _ := auth.NewJWTManager(testSecret, auth.SessionTTL).Issue(1, "admin", "no-such-session")
	if rec := do(srv, http.MethodGet, "/api/auth/me", "", &http.Cookie{Name: auth.CookieName, Value: forged}); rec.Code != http.StatusUnauthorized {
		t.Fatalf("JWT без сессии: статус %d, ожидали 401", rec.Code)
	}

	login := do(srv, http.MethodPost, "/api/auth/login", `{"email":"admin@impulse.ru","password":"impulse123"}`, nil)
	c := sessionCookie(login)

	rec := do(srv, http.MethodGet, "/api/auth/me", "", c)
	if rec.Code != http.StatusOK {
		t.Fatalf("me после входа: статус %d; тело: %s", rec.Code, rec.Body.String())
	}
	var u UserResponse
	json.NewDecoder(rec.Body).Decode(&u)
	if u.ID != 1 || u.Role != "admin" {
		t.Errorf("me вернул %+v", u)
	}

	out := do(srv, http.MethodPost, "/api/auth/logout", "", c)
	if out.Code != http.StatusNoContent {
		t.Fatalf("logout: статус %d, ожидали 204", out.Code)
	}
	if cleared := sessionCookie(out); cleared == nil || cleared.MaxAge >= 0 {
		t.Errorf("logout должен стереть cookie, получили %+v", cleared)
	}
	if rec := do(srv, http.MethodGet, "/api/auth/me", "", c); rec.Code != http.StatusUnauthorized {
		t.Fatalf("старая cookie после выхода: статус %d, ожидали 401", rec.Code)
	}
	if rec := do(srv, http.MethodPost, "/api/auth/logout", "", nil); rec.Code != http.StatusNoContent {
		t.Fatalf("logout гостем: статус %d, ожидали 204", rec.Code)
	}
}
