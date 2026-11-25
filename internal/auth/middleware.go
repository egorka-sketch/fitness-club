package auth

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
)

const CookieName = "access_token"

func SetCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   int(SessionTTL.Seconds()),
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}

func ClearCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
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
