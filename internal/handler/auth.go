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
		handleError(w, err)
		return
	}
	if !h.startSession(w, user) {
		return
	}
	writeJson(w, http.StatusCreated, toUserResp(user))
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		handleError(w, ValErrors{Msg: "некорректный json"})
		return
	}
	user, err := h.users.GetByEmail(r.Context(), strings.TrimSpace(req.Email))
	if errors.Is(err, repository.ErrNotFound) {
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

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	if p, ok := auth.PrincipalFrom(r.Context()); ok {
		h.sessions.Delete(p.SessionID)
	}
	auth.ClearCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	p, _ := auth.PrincipalFrom(r.Context())
	user, err := h.users.GetByID(r.Context(), p.UserID)
	if errors.Is(err, repository.ErrNotFound) {
		writeJsonError(w, http.StatusUnauthorized, "unauthorized", "требуется авторизация")
		return
	}
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusOK, toUserResp(user))
}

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
