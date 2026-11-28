package handler

import (
	"encoding/json"
	"fmt"
	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type SessionClassTypeResp struct {
	ID        int    `json:"id"`
	Name      string `json:"name"`
	Color     string `json:"color"`
	Intensity string `json:"intensity"`
}

type SessionTrainerResp struct {
	ID       int     `json:"id"`
	Name     string  `json:"name"`
	PhotoURL *string `json:"photo_url"`
}

type MyBookingResp struct {
	ID     int    `json:"id"`
	Status string `json:"status"`
}

type SessionResponse struct {
	ID          int                  `json:"id"`
	ClassType   SessionClassTypeResp `json:"class_type"`
	Trainer     SessionTrainerResp   `json:"trainer"`
	StartsAt    string               `json:"starts_at"`
	EndsAt      string               `json:"ends_at"`
	Room        string               `json:"room"`
	Capacity    int                  `json:"capacity"`
	BookedCount int                  `json:"booked_count"`
	Status      string               `json:"status"`
	MyBooking   *MyBookingResp       `json:"my_booking"`
}

func toSessionResp(s repository.Session) SessionResponse {
	var mine *MyBookingResp
	if s.MyBookingID != nil {
		mine = &MyBookingResp{ID: *s.MyBookingID, Status: "booked"}
	}
	return SessionResponse{
		ID:          s.ID,
		ClassType:   SessionClassTypeResp{ID: s.ClassTypeID, Name: s.ClassTypeName, Color: s.Color, Intensity: s.Intensity},
		Trainer:     SessionTrainerResp{ID: s.TrainerID, Name: s.TrainerName, PhotoURL: s.PhotoURL},
		StartsAt:    s.StartsAt.In(clubTZ).Format(time.RFC3339),
		EndsAt:      s.EndsAt.In(clubTZ).Format(time.RFC3339),
		Room:        s.Room,
		Capacity:    s.Capacity,
		BookedCount: s.BookedCount,
		Status:      s.Status,
		MyBooking:   mine,
	}
}

type CreateSessionRequest struct {
	ClassTypeID int    `json:"class_type_id"`
	TrainerID   int    `json:"trainer_id"`
	StartsAt    string `json:"starts_at"`
	Room        string `json:"room"`
	Capacity    int    `json:"capacity"`
}

func validateNewSession(req CreateSessionRequest) (repository.NewSession, error) {
	if req.ClassTypeID < 1 {
		return repository.NewSession{}, ValErrors{Msg: "укажите вид занятий"}
	}
	if req.TrainerID < 1 {
		return repository.NewSession{}, ValErrors{Msg: "укажите тренера"}
	}
	startsAt, err := time.Parse(time.RFC3339, req.StartsAt)
	if err != nil {
		return repository.NewSession{}, ValErrors{Msg: "начало занятия: дата и время в формате RFC 3339"}
	}
	room := strings.TrimSpace(req.Room)
	if room == "" {
		return repository.NewSession{}, ValErrors{Msg: "укажите зал"}
	}
	if utf8.RuneCountInString(room) > 40 {
		return repository.NewSession{}, ValErrors{Msg: "название зала не длиннее 40 символов"}
	}
	if req.Capacity < 1 || req.Capacity > 100 {
		return repository.NewSession{}, ValErrors{Msg: "вместимость: целое число от 1 до 100"}
	}
	return repository.NewSession{
		ClassTypeID: req.ClassTypeID,
		TrainerID:   req.TrainerID,
		StartsAt:    startsAt,
		Room:        room,
		Capacity:    req.Capacity,
	}, nil
}
func optionalPositiveInt(r *http.Request, key string) (*int, error) {
	s := r.URL.Query().Get(key)
	if s == "" {
		return nil, nil
	}
	n, err := strconv.Atoi(s)
	if err != nil || n < 1 {
		return nil, ValErrors{Msg: fmt.Sprintf("параметр %s должен быть положительным целым числом", key)}
	}
	return &n, nil
}

func requiredDate(r *http.Request, key string) (time.Time, error) {
	d, err := time.ParseInLocation(time.DateOnly, r.URL.Query().Get(key), clubTZ)
	if err != nil {
		return time.Time{}, ValErrors{Msg: fmt.Sprintf("параметр %s обязателен: дата в формате ГГГГ-ММ-ДД", key)}
	}
	return d, nil
}
func parseSessionFilter(r *http.Request) (repository.SessionFilter, error) {
	from, err := requiredDate(r, "from")
	if err != nil {
		return repository.SessionFilter{}, err
	}
	to, err := requiredDate(r, "to")
	if err != nil {
		return repository.SessionFilter{}, err
	}
	if to.Before(from) {
		return repository.SessionFilter{}, ValErrors{Msg: "параметр to не может быть раньше from"}
	}
	if to.Sub(from) > 30*24*time.Hour {
		return repository.SessionFilter{}, ValErrors{Msg: "диапазон дат не больше 31 дня"}
	}
	classTypeID, err := optionalPositiveInt(r, "class_type_id")
	if err != nil {
		return repository.SessionFilter{}, err
	}
	trainerID, err := optionalPositiveInt(r, "trainer_id")
	if err != nil {
		return repository.SessionFilter{}, err
	}

	f := repository.SessionFilter{
		From:             from,
		To:               to.AddDate(0, 0, 1),
		ClassTypeID:      classTypeID,
		TrainerID:        trainerID,
		IncludeCancelled: r.URL.Query().Get("include_cancelled") == "true",
	}
	if p, ok := auth.PrincipalFrom(r.Context()); ok && p.Role == string(repository.RoleClient) {
		f.ViewerID = p.UserID
	}
	return f, nil
}
func (h *Handler) ListSessions(w http.ResponseWriter, r *http.Request) {
	f, err := parseSessionFilter(r)
	if err != nil {
		handleError(w, err)
		return
	}
	items, err := h.schedule.List(r.Context(), f)
	if err != nil {
		handleError(w, err)
		return
	}
	resp := make([]SessionResponse, 0, len(items))
	for _, s := range items {
		resp = append(resp, toSessionResp(s))
	}
	writeList(w, resp)
}
func (h *Handler) CreateSession(w http.ResponseWriter, r *http.Request) {
	var req CreateSessionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		handleError(w, ValErrors{Msg: "некорректный json"})
		return
	}
	n, err := validateNewSession(req)
	if err != nil {
		handleError(w, err)
		return
	}
	s, err := h.schedule.Create(r.Context(), n)
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusCreated, toSessionResp(s))
}

func (h *Handler) CancelSession(w http.ResponseWriter, r *http.Request) {
	id, err := pathID(r)
	if err != nil {
		handleError(w, err)
		return
	}
	s, err := h.schedule.Cancel(r.Context(), id)
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusOK, toSessionResp(s))
}
