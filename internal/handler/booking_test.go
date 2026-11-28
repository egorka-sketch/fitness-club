package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"testing"
	"time"

	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
)

type fakeBookings struct {
	booking repository.Booking
	items   []repository.Booking
	total   int
	err     error

	gotUser  int
	gotID    int
	gotScope string
	gotLimit int
}

var _ repository.BookingRepository = (*fakeBookings)(nil)

func (f *fakeBookings) Create(_ context.Context, userID, sessionID int) (repository.Booking, error) {
	f.gotUser, f.gotID = userID, sessionID
	return f.booking, f.err
}

func (f *fakeBookings) Cancel(_ context.Context, userID, bookingID int) (repository.Booking, error) {
	f.gotUser, f.gotID = userID, bookingID
	return f.booking, f.err
}

func (f *fakeBookings) ListByUser(_ context.Context, userID int, scope string, limit int) ([]repository.Booking, int, error) {
	f.gotUser, f.gotScope, f.gotLimit = userID, scope, limit
	return f.items, f.total, f.err
}

func bookingServer(f *fakeBookings) http.Handler {
	h := NewHandler(nil, nil, nil, nil, f, nil, nil)
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/sessions/{id}/bookings", h.CreateBooking)
	mux.HandleFunc("POST /api/bookings/{id}/cancel", h.CancelBooking)
	mux.HandleFunc("GET /api/me/bookings", h.ListMyBookings)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := auth.Principal{UserID: 7, Role: "client"}
		mux.ServeHTTP(w, r.WithContext(auth.WithPrincipal(r.Context(), p)))
	})
}

func sampleBooking(status string, cancelledAt *time.Time) repository.Booking {
	phone := "+79171234567"
	bookingID := 501
	return repository.Booking{
		ID: 501, UserID: 7, UserName: "Клиентов Иван", UserPhone: &phone,
		Status: status, CreatedAt: time.Date(2026, 11, 10, 5, 30, 0, 0, time.UTC), CancelledAt: cancelledAt,
		Session: repository.Session{
			ID: 101, ClassTypeID: 5, ClassTypeName: "Йога", Color: "violet", Intensity: "low",
			TrainerID: 2, TrainerName: "Соколова Марина",
			StartsAt: time.Date(2026, 11, 16, 15, 0, 0, 0, time.UTC),
			EndsAt:   time.Date(2026, 11, 16, 16, 15, 0, 0, time.UTC),
			Room:     "Студия", Capacity: 14, BookedCount: 11, Status: "scheduled", MyBookingID: &bookingID,
		},
	}
}

func decodeBody(t *testing.T, rec interface{ Bytes() []byte }) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(rec.Bytes(), &m); err != nil {
		t.Fatalf("тело не JSON: %v", err)
	}
	return m
}

func TestBookingBadPathID(t *testing.T) {
	srv := bookingServer(&fakeBookings{})
	for _, path := range []string{"/api/sessions/abc/bookings", "/api/sessions/0/bookings", "/api/bookings/-5/cancel", "/api/bookings/x/cancel"} {
		t.Run(path, func(t *testing.T) {
			rec := do(srv, http.MethodPost, path, "", nil)
			if rec.Code != http.StatusNotFound || errorCode(t, rec) != "not_found" {
				t.Fatalf("статус %d, ожидали 404 not_found", rec.Code)
			}
		})
	}
}

func TestCreateBookingSuccess(t *testing.T) {
	f := &fakeBookings{booking: sampleBooking("booked", nil)}
	rec := do(bookingServer(f), http.MethodPost, "/api/sessions/101/bookings", "", nil)
	if rec.Code != http.StatusCreated {
		t.Fatalf("статус %d, ожидали 201; тело: %s", rec.Code, rec.Body.String())
	}
	if f.gotUser != 7 || f.gotID != 101 {
		t.Errorf("в репозиторий ушли user=%d, session=%d", f.gotUser, f.gotID)
	}
	got := decodeBody(t, rec.Body)
	if got["status"] != "booked" || got["created_at"] != "2026-11-10T09:30:00+04:00" {
		t.Errorf("запись: %v", got)
	}
	if v, ok := got["cancelled_at"]; !ok || v != nil {
		t.Errorf("cancelled_at должен быть null: %v", got)
	}
	user := got["user"].(map[string]any)
	if user["id"] != float64(7) || user["name"] != "Клиентов Иван" || user["phone"] != "+79171234567" {
		t.Errorf("user = %v", user)
	}
	session := got["session"].(map[string]any)
	if session["starts_at"] != "2026-11-16T19:00:00+04:00" || session["booked_count"] != float64(11) {
		t.Errorf("session = %v", session)
	}
	if mine := session["my_booking"].(map[string]any); mine["id"] != float64(501) {
		t.Errorf("my_booking = %v", mine)
	}
}

func TestCreateBookingErrors(t *testing.T) {
	tests := []struct {
		err        error
		wantStatus int
		wantCode   string
	}{
		{repository.ErrSessionUnavailable, http.StatusConflict, "session_unavailable"},
		{repository.ErrAlreadyBooked, http.StatusConflict, "already_booked"},
		{repository.ErrNoSeats, http.StatusConflict, "no_seats"},
		{repository.ErrNoActiveMembership, http.StatusConflict, "no_active_membership"},
		{repository.ErrNoVisitsLeft, http.StatusConflict, "no_visits_left"},
		{repository.ErrNotFound, http.StatusNotFound, "not_found"},
		{errors.New("база недоступна"), http.StatusInternalServerError, "internal"},
	}
	for _, tt := range tests {
		t.Run(tt.wantCode, func(t *testing.T) {
			srv := bookingServer(&fakeBookings{err: tt.err})
			rec := do(srv, http.MethodPost, "/api/sessions/101/bookings", "", nil)
			if rec.Code != tt.wantStatus || errorCode(t, rec) != tt.wantCode {
				t.Fatalf("статус %d, ожидали %d %s", rec.Code, tt.wantStatus, tt.wantCode)
			}
		})
	}
}

func TestCancelBooking(t *testing.T) {
	at := time.Date(2026, 11, 14, 8, 0, 0, 0, time.UTC)
	f := &fakeBookings{booking: sampleBooking("cancelled", &at)}
	rec := do(bookingServer(f), http.MethodPost, "/api/bookings/501/cancel", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("статус %d, ожидали 200; тело: %s", rec.Code, rec.Body.String())
	}
	if f.gotUser != 7 || f.gotID != 501 {
		t.Errorf("в репозиторий ушли user=%d, booking=%d", f.gotUser, f.gotID)
	}
	got := decodeBody(t, rec.Body)
	if got["status"] != "cancelled" || got["cancelled_at"] != "2026-11-14T12:00:00+04:00" {
		t.Errorf("запись: %v", got)
	}

	for _, tc := range []struct {
		err      error
		wantCode string
	}{
		{repository.ErrCancelTooLate, "cancel_too_late"},
		{repository.ErrNotFound, "not_found"},
	} {
		srv := bookingServer(&fakeBookings{err: tc.err})
		rec := do(srv, http.MethodPost, "/api/bookings/501/cancel", "", nil)
		if errorCode(t, rec) != tc.wantCode {
			t.Errorf("для %v ожидали код %s", tc.err, tc.wantCode)
		}
	}
}

func TestListMyBookingsValidation(t *testing.T) {
	srv := bookingServer(&fakeBookings{})
	for name, query := range map[string]string{
		"нет scope":       "",
		"чужой scope":     "scope=all",
		"limit ноль":      "scope=past&limit=0",
		"limit 101":       "scope=past&limit=101",
		"limit не число":  "scope=past&limit=abc",
		"limit отрицател": "scope=upcoming&limit=-1",
	} {
		t.Run(name, func(t *testing.T) {
			rec := do(srv, http.MethodGet, "/api/me/bookings?"+query, "", nil)
			if rec.Code != http.StatusBadRequest || errorCode(t, rec) != "validation_error" {
				t.Fatalf("статус %d, ожидали 400 validation_error", rec.Code)
			}
		})
	}
}

func TestListMyBookings(t *testing.T) {
	f := &fakeBookings{}
	rec := do(bookingServer(f), http.MethodGet, "/api/me/bookings?scope=upcoming", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("статус %d; тело: %s", rec.Code, rec.Body.String())
	}
	if f.gotUser != 7 || f.gotScope != "upcoming" || f.gotLimit != 20 {
		t.Errorf("в репозиторий ушли user=%d scope=%q limit=%d, ожидали 7 upcoming 20", f.gotUser, f.gotScope, f.gotLimit)
	}
	empty := decodeBody(t, rec.Body)
	if items, ok := empty["items"].([]any); !ok || len(items) != 0 || empty["total"] != float64(0) {
		t.Fatalf("пустой список должен быть []: %v", empty)
	}

	f = &fakeBookings{items: []repository.Booking{sampleBooking("booked", nil)}, total: 42}
	rec = do(bookingServer(f), http.MethodGet, "/api/me/bookings?scope=past&limit=5", "", nil)
	body := decodeBody(t, rec.Body)
	if f.gotLimit != 5 || f.gotScope != "past" {
		t.Errorf("scope=%q limit=%d", f.gotScope, f.gotLimit)
	}
	if body["total"] != float64(42) || len(body["items"].([]any)) != 1 {
		t.Errorf("total должен быть общим числом, а не длиной страницы: %v", body)
	}
}
