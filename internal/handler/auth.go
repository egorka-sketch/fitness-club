package handler

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"

	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
)

// Регистрация и вход перенесены из лаб 9 и 10. Отличия:
//   - логин — это email, а при регистрации сохраняется и профиль (ФИО, телефон, дата рождения);
//   - JWT не возвращается в JSON, а только ставится в httpOnly-cookie;
//   - после регистрации пользователь сразу вошёл (cookie ставится и здесь);
//   - в ответ приходит пользователь целиком, как описано в docs/api.md.

// Register — POST /api/auth/register
func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		handleError(w, ValErrors{Msg: "некорректный json"})
		return
	}
	user, err := validateRegister(req)
	if err != nil {
		handleError(w, err)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		handleError(w, err)
		return
	}
	user.PasswordHash = string(hash)

	user, err = h.users.Create(r.Context(), user)
	if err != nil {
		handleError(w, err) // ErrEmailTaken → 409 email_taken
		return
	}
	if !h.startSession(w, user) {
		return
	}
	writeJson(w, http.StatusCreated, toUserResp(user))
}

// Login — POST /api/auth/login
func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		handleError(w, ValErrors{Msg: "некорректный json"})
		return
	}
	user, err := h.users.GetByEmail(r.Context(), strings.TrimSpace(req.Email))
	if errors.Is(err, repository.ErrNotFound) {
		// Одинаковый ответ и для «нет такого email», и для «неверный пароль»:
		// так нельзя перебором узнать, какие адреса зарегистрированы
		writeJsonError(w, http.StatusUnauthorized, "invalid_credentials", "Неверный email или пароль")
		return
	}
	if err != nil {
		handleError(w, err)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)) != nil {
		writeJsonError(w, http.StatusUnauthorized, "invalid_credentials", "Неверный email или пароль")
		return
	}
	if !h.startSession(w, user) {
		return
	}
	writeJson(w, http.StatusOK, toUserResp(user))
}

// Logout — POST /api/auth/logout, за auth.Optional. Удаляем сессию из jti — после этого
// тот же JWT уже не пройдёт проверку, даже если его кто-то сохранил.
// Выход доступен и без входа (токен истёк, сервер перезапускался): тогда просто стираем cookie.
func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	if p, ok := auth.PrincipalFrom(r.Context()); ok {
		h.sessions.Delete(p.SessionID)
	}
	auth.ClearCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

// Me — GET /api/auth/me, за auth.RequireAuth: Principal уже лежит в context.
func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	p, _ := auth.PrincipalFrom(r.Context())
	user, err := h.users.GetByID(r.Context(), p.UserID)
	if errors.Is(err, repository.ErrNotFound) {
		// Сессия есть, а пользователя уже нет в базе
		writeJsonError(w, http.StatusUnauthorized, "unauthorized", "требуется авторизация")
		return
	}
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusOK, toUserResp(user))
}

// startSession создаёт сессию, выпускает JWT с её id в jti и ставит cookie, как Login в лабе 10.
// false — уже ответили ошибкой.
func (h *Handler) startSession(w http.ResponseWriter, user repository.User) bool {
	sid, err := h.sessions.Create(user.ID, string(user.Role))
	if err != nil {
		handleError(w, err)
		return false
	}
	token, err := h.tokens.Issue(user.ID, string(user.Role), sid)
	if err != nil {
		h.sessions.Delete(sid)
		handleError(w, err)
		return false
	}
	auth.SetCookie(w, token)
	return true
}
