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

var clubTZ = time.FixedZone("Europe/Samara", 4*60*60)

type Handler struct {
	users       repository.UserRepository
	catalog     repository.CatalogRepository
	memberships repository.MembershipRepository
	schedule    repository.SessionRepository
	bookings    repository.BookingRepository
	sessions    *auth.SessionStore
	tokens      *auth.JWTManager
}

func today() time.Time {
	n := time.Now().In(clubTZ)
	return time.Date(n.Year(), n.Month(), n.Day(), 0, 0, 0, 0, clubTZ)
}
func NewHandler(users repository.UserRepository, catalog repository.CatalogRepository, memberships repository.MembershipRepository, schedule repository.SessionRepository, bookings repository.BookingRepository, sessions *auth.SessionStore, tokens *auth.JWTManager) *Handler {
	return &Handler{
		users:       users,
		catalog:     catalog,
		memberships: memberships,
		schedule:    schedule,
		bookings:    bookings,
		sessions:    sessions,
		tokens:      tokens,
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

func writeJsonError(w http.ResponseWriter, status int, code, msg string) {
	writeJson(w, status, map[string]string{"error": msg, "code": code})
}

var knownErrors = []struct {
	err    error
	status int
	code   string
	msg    string
}{
	{repository.ErrNotFound, http.StatusNotFound, "not_found", "Не найдено"},
	{repository.ErrEmailTaken, http.StatusConflict, "email_taken", "Этот email уже зарегистрирован"},
	{repository.ErrHasActiveMembership, http.StatusConflict, "has_active_membership", "У клиента уже есть абонемент"},
	{repository.ErrSessionUnavailable, http.StatusConflict, "session_unavailable", "Занятие отменено или уже началось"},
	{repository.ErrAlreadyBooked, http.StatusConflict, "already_booked", "Вы уже записаны на это занятие"},
	{repository.ErrNoSeats, http.StatusConflict, "no_seats", "Свободных мест нет"},
	{repository.ErrNoActiveMembership, http.StatusConflict, "no_active_membership", "Нет действующего абонемента на дату занятия"},
	{repository.ErrNoVisitsLeft, http.StatusConflict, "no_visits_left", "В абонементе закончились посещения"},
	{repository.ErrCancelTooLate, http.StatusConflict, "cancel_too_late", "Отменить запись можно не позже чем за 2 часа до начала"},
	{repository.ErrTrainerBusy, http.StatusConflict, "trainer_busy", "У тренера в это время уже есть занятие"},
	{repository.ErrRoomBusy, http.StatusConflict, "room_busy", "Зал в это время занят"},
	{repository.ErrBadReference, http.StatusBadRequest, "validation_error", "Вид занятий или тренер не найден"},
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
