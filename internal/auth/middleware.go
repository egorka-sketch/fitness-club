package auth

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
)

// CookieName — имя httpOnly-cookie с JWT (docs/api.md, раздел 1).
// В лабе 10 токен можно было передать и в заголовке Authorization: Bearer, а здесь его носит
// только браузер в cookie: фронт токен не видит, поэтому украсть его через XSS тоже нельзя.
const CookieName = "access_token"

func SetCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   int(SessionTTL.Seconds()), // столько же, сколько живут JWT и сессия
		HttpOnly: true,                      // JavaScript на странице не может прочитать cookie
		SameSite: http.SameSiteLaxMode,
		// Secure: true — включить, когда сайт будет работать по HTTPS
	})
}

func ClearCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1, // браузер удаляет cookie
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}

func TokenFromRequest(r *http.Request) (string, bool) {
	c, err := r.Cookie(CookieName)
	if err != nil || c.Value == "" {
		return "", false
	}
	return c.Value, true
}

var (
	errNoToken      = errors.New("требуется авторизация")
	errSessionEnded = errors.New("сессия завершена, войдите снова")
)

// authenticate — общая проверка для RequireAuth и Optional, как в RequireAuth из лабы 10:
//  1. подпись и срок JWT;
//  2. сессия с id из jti ещё есть в SessionStore (её нет после выхода или перезапуска сервера);
//  3. sub — число, id пользователя.
func authenticate(jm *JWTManager, store *SessionStore, r *http.Request) (Principal, error) {
	token, ok := TokenFromRequest(r)
	if !ok {
		return Principal{}, errNoToken
	}
	claims, err := jm.Parse(token)
	if err != nil {
		return Principal{}, err
	}
	if _, ok := store.Get(claims.ID); !ok {
		return Principal{}, errSessionEnded
	}
	userID, err := strconv.Atoi(claims.Subject)
	if err != nil {
		return Principal{}, ErrInvalidToken
	}
	return Principal{UserID: userID, Role: claims.Role, SessionID: claims.ID}, nil
}

// RequireAuth пропускает запрос дальше, только если токен действителен и сессия не завершена.
func RequireAuth(jm *JWTManager, store *SessionStore, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		p, err := authenticate(jm, store, r)
		if err != nil {
			writeError(w, http.StatusUnauthorized, "unauthorized", err.Error())
			return
		}
		next(w, r.WithContext(WithPrincipal(r.Context(), p)))
	}
}

// RequireRole проверяет роль. Ставится внутри RequireAuth, как в лабе 10:
//
//	auth.RequireAuth(jm, sessions, auth.RequireRole("admin", h.CreateSession))
//
// Тогда гость получит 401 от RequireAuth, а вошедший с чужой ролью — 403 отсюда.
func RequireRole(role string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		p, ok := PrincipalFrom(r.Context())
		if !ok || p.Role != role {
			writeError(w, http.StatusForbidden, "forbidden", "недостаточно прав")
			return
		}
		next(w, r)
	}
}

// Optional — «мягкая» проверка для публичных маршрутов, например GET /api/sessions:
// если токен действителен, кладём Principal в context (чтобы заполнить my_booking),
// если нет — пускаем как гостя, без 401.
func Optional(jm *JWTManager, store *SessionStore, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if p, err := authenticate(jm, store, r); err == nil {
			r = r.WithContext(WithPrincipal(r.Context(), p))
		}
		next(w, r)
	}
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"error": msg, "code": code})
}
