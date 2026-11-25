package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
)

// clubTZ — часовой пояс клуба (Самара, UTC+4, без перехода на летнее время).
// Все даты и время в ответах API отдаются в нём (docs/api.md, раздел 1).
var clubTZ = time.FixedZone("Europe/Samara", 4*60*60)

// Handler держит зависимости всех HTTP-обработчиков.
// Когда появятся новые сущности (тарифы, занятия, записи), их репозитории добавляются сюда же.
type Handler struct {
	users    repository.UserRepository
	sessions *auth.SessionStore
	tokens   *auth.JWTManager
}

func NewHandler(users repository.UserRepository, sessions *auth.SessionStore, tokens *auth.JWTManager) *Handler {
	return &Handler{
		users:    users,
		sessions: sessions,
		tokens:   tokens,
	}
}

type ValErrors struct {
	Msg string `json:"msg"`
}

func (e ValErrors) Error() string {
	return e.Msg
}

func writeJson(w http.ResponseWriter, status int, d any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(d)
}

// writeJsonError отвечает ошибкой в формате из docs/api.md: {"error": "...", "code": "..."}
func writeJsonError(w http.ResponseWriter, status int, code, msg string) {
	writeJson(w, status, map[string]string{"error": msg, "code": code})
}

// knownErrors — какие ошибки репозиториев во что превращаются в ответе.
// Новые бизнес-ошибки (no_seats, cancel_too_late и т.д.) добавляются сюда одной строкой.
var knownErrors = []struct {
	err    error
	status int
	code   string
	msg    string
}{
	{repository.ErrNotFound, http.StatusNotFound, "not_found", "Не найдено"},
	{repository.ErrEmailTaken, http.StatusConflict, "email_taken", "Этот email уже зарегистрирован"},
}

func handleError(w http.ResponseWriter, err error) {
	var ve ValErrors
	if errors.As(err, &ve) {
		writeJsonError(w, http.StatusBadRequest, "validation_error", ve.Error())
		return
	}
	for _, k := range knownErrors {
		if errors.Is(err, k.err) {
			writeJsonError(w, k.status, k.code, k.msg)
			return
		}
	}
	log.Println("внутренняя ошибка", err)
	writeJsonError(w, http.StatusInternalServerError, "internal", "внутренняя ошибка")
}

func queryInt(r *http.Request, key string, def int) (int, error) {
	s := r.URL.Query().Get(key)
	if s == "" {
		return def, nil
	}

	return strconv.Atoi(s)
}
