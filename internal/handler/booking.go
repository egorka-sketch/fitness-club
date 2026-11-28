package handler

import (
	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
	"net/http"
	"strconv"
	"time"
)

type BookingUserResp struct {
	ID    int     `json:"id"`
	Name  string  `json:"name"`
	Phone *string `json:"phone"`
}

type BookingResponse struct {
	ID          int             `json:"id"`
	Session     SessionResponse `json:"session"`
	User        BookingUserResp `json:"user"`
	Status      string          `json:"status"`
	CreatedAt   string          `json:"created_at"`
	CancelledAt *string         `json:"cancelled_at"`
}

func toBookingResp(b repository.Booking) BookingResponse {
	var cancelledAt *string
	if b.CancelledAt != nil {
		s := b.CancelledAt.In(clubTZ).Format(time.RFC3339)
		cancelledAt = &s
	}
	return BookingResponse{
		ID:          b.ID,
		Session:     toSessionResp(b.Session),
		User:        BookingUserResp{ID: b.UserID, Name: b.UserName, Phone: b.UserPhone},
		Status:      b.Status,
		CreatedAt:   b.CreatedAt.In(clubTZ).Format(time.RFC3339),
		CancelledAt: cancelledAt,
	}
}
func pathID(r *http.Request) (int, error) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		return 0, repository.ErrNotFound
	}
	return id, nil
}
func (h *Handler) CreateBooking(w http.ResponseWriter, r *http.Request) {
	sessionID, err := pathID(r)
	if err != nil {
		handleError(w, err)
		return
	}
	p, _ := auth.PrincipalFrom(r.Context())
	b, err := h.bookings.Create(r.Context(), p.UserID, sessionID)
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusCreated, toBookingResp(b))
}

func (h *Handler) CancelBooking(w http.ResponseWriter, r *http.Request) {
	bookingID, err := pathID(r)
	if err != nil {
		handleError(w, err)
		return
	}
	p, _ := auth.PrincipalFrom(r.Context())
	b, err := h.bookings.Cancel(r.Context(), p.UserID, bookingID)
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusOK, toBookingResp(b))
}
func (h *Handler) ListMyBookings(w http.ResponseWriter, r *http.Request) {
	scope := r.URL.Query().Get("scope")
	if scope != "upcoming" && scope != "past" {
		handleError(w, ValErrors{Msg: "параметр scope: upcoming или past"})
		return
	}
	limit, err := queryInt(r, "limit", 20)
	if err != nil || limit < 1 || limit > 100 {
		handleError(w, ValErrors{Msg: "limit должен быть целым числом от 1 до 100"})
		return
	}
	p, _ := auth.PrincipalFrom(r.Context())
	items, total, err := h.bookings.ListByUser(r.Context(), p.UserID, scope, limit)
	if err != nil {
		handleError(w, err)
		return
	}
	resp := make([]BookingResponse, 0, len(items))
	for _, b := range items {
		resp = append(resp, toBookingResp(b))
	}
	writeJson(w, http.StatusOK, listResponse[BookingResponse]{Items: resp, Total: total})
}
