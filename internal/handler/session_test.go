package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
)

type fakeSchedule struct {
	items   []repository.Session
	got     repository.SessionFilter
	session repository.Session
	gotNew  repository.NewSession
	gotID   int
	err     error
}

var _ repository.SessionRepository = (*fakeSchedule)(nil)

func (f *fakeSchedule) List(_ context.Context, flt repository.SessionFilter) ([]repository.Session, error) {
	f.got = flt
	return f.items, f.err
}

func (f *fakeSchedule) Create(_ context.Context, n repository.NewSession) (repository.Session, error) {
	f.gotNew = n
	return f.session, f.err
}

func (f *fakeSchedule) Cancel(_ context.Context, id int) (repository.Session, error) {
	f.gotID = id
	return f.session, f.err
}

func scheduleServer(f *fakeSchedule) http.Handler {
	h := NewHandler(nil, nil, nil, f, nil, nil, nil)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/sessions", h.ListSessions)
	mux.HandleFunc("POST /api/sessions", h.CreateSession)
	mux.HandleFunc("POST /api/sessions/{id}/cancel", h.CancelSession)
	return mux
}

func TestListSessionsValidation(t *testing.T) {
	srv := scheduleServer(&fakeSchedule{})
	for name, query := range map[string]string{
		"нет from":               "to=2026-11-20",
		"нет to":                 "from=2026-11-20",
		"кривая дата":            "from=2026-02-31&to=2026-03-01",
		"to раньше from":         "from=2026-11-20&to=2026-11-19",
		"диапазон 40 дней":       "from=2026-11-01&to=2026-12-10",
		"trainer_id не число":    "from=2026-11-16&to=2026-11-22&trainer_id=abc",
		"class_type_id ноль":     "from=2026-11-16&to=2026-11-22&class_type_id=0",
		"trainer_id отрицателен": "from=2026-11-16&to=2026-11-22&trainer_id=-2",
	} {
		t.Run(name, func(t *testing.T) {
			rec := do(srv, http.MethodGet, "/api/sessions?"+query, "", nil)
			if rec.Code != http.StatusBadRequest || errorCode(t, rec) != "validation_error" {
				t.Fatalf("статус %d, ожидали 400 validation_error", rec.Code)
			}
		})
	}
}

func TestListSessionsRangeLimit(t *testing.T) {
	srv := scheduleServer(&fakeSchedule{})
	rec := do(srv, http.MethodGet, "/api/sessions?from=2026-11-01&to=2026-12-01", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("31 день включительно должен проходить: статус %d", rec.Code)
	}
}

func TestListSessionsFilter(t *testing.T) {
	f := &fakeSchedule{}
	srv := scheduleServer(f)
	rec := do(srv, http.MethodGet, "/api/sessions?from=2026-11-16&to=2026-11-22&trainer_id=2&include_cancelled=true", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("статус %d; тело: %s", rec.Code, rec.Body.String())
	}
	wantFrom := time.Date(2026, 11, 16, 0, 0, 0, 0, clubTZ)
	wantTo := time.Date(2026, 11, 23, 0, 0, 0, 0, clubTZ)
	if !f.got.From.Equal(wantFrom) || !f.got.To.Equal(wantTo) {
		t.Errorf("период = %v – %v, ожидали %v – %v", f.got.From, f.got.To, wantFrom, wantTo)
	}
	if f.got.TrainerID == nil || *f.got.TrainerID != 2 || f.got.ClassTypeID != nil {
		t.Errorf("фильтры: trainer=%v class_type=%v", f.got.TrainerID, f.got.ClassTypeID)
	}
	if !f.got.IncludeCancelled || f.got.ViewerID != 0 {
		t.Errorf("include_cancelled=%v, viewer=%d", f.got.IncludeCancelled, f.got.ViewerID)
	}
}

func TestListSessionsViewer(t *testing.T) {
	for name, tt := range map[string]struct {
		principal *auth.Principal
		want      int
	}{
		"клиент": {&auth.Principal{UserID: 7, Role: "client"}, 7},
		"админ":  {&auth.Principal{UserID: 1, Role: "admin"}, 0},
		"гость":  {nil, 0},
	} {
		t.Run(name, func(t *testing.T) {
			f := &fakeSchedule{}
			req := httptest.NewRequest(http.MethodGet, "/api/sessions?from=2026-11-16&to=2026-11-22", nil)
			if tt.principal != nil {
				req = req.WithContext(auth.WithPrincipal(req.Context(), *tt.principal))
			}
			rec := httptest.NewRecorder()
			scheduleServer(f).ServeHTTP(rec, req)
			if rec.Code != http.StatusOK || f.got.ViewerID != tt.want {
				t.Fatalf("статус %d, ViewerID = %d, ожидали %d", rec.Code, f.got.ViewerID, tt.want)
			}
		})
	}
}

func TestListSessionsResponse(t *testing.T) {
	rec := do(scheduleServer(&fakeSchedule{}), http.MethodGet, "/api/sessions?from=2026-11-16&to=2026-11-22", "", nil)
	var empty map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&empty); err != nil {
		t.Fatal(err)
	}
	if items, ok := empty["items"].([]any); !ok || len(items) != 0 {
		t.Fatalf("пустой список должен быть []: %v", empty)
	}

	bookingID := 501
	srv := scheduleServer(&fakeSchedule{items: []repository.Session{
		{
			ID: 101, ClassTypeID: 5, ClassTypeName: "Йога", Color: "violet", Intensity: "low",
			TrainerID: 2, TrainerName: "Соколова Марина",
			StartsAt: time.Date(2026, 11, 16, 15, 0, 0, 0, time.UTC),
			EndsAt:   time.Date(2026, 11, 16, 16, 15, 0, 0, time.UTC),
			Room:     "Студия", Capacity: 14, BookedCount: 11, Status: "scheduled", MyBookingID: &bookingID,
		},
		{
			ID: 102, ClassTypeID: 1, ClassTypeName: "Функциональный тренинг", Color: "lime", Intensity: "high",
			TrainerID: 1, TrainerName: "Тренеров Пётр",
			StartsAt: time.Date(2026, 11, 16, 16, 0, 0, 0, time.UTC),
			EndsAt:   time.Date(2026, 11, 16, 17, 0, 0, 0, time.UTC),
			Room:     "Зал 1", Capacity: 18, Status: "cancelled",
		},
	}})
	rec = do(srv, http.MethodGet, "/api/sessions?from=2026-11-16&to=2026-11-22", "", nil)
	var body map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	items := body["items"].([]any)
	first := items[0].(map[string]any)
	second := items[1].(map[string]any)

	if body["total"] != float64(2) || first["starts_at"] != "2026-11-16T19:00:00+04:00" || first["ends_at"] != "2026-11-16T20:15:00+04:00" {
		t.Errorf("первое занятие: %v", first)
	}
	if first["booked_count"] != float64(11) || first["status"] != "scheduled" {
		t.Errorf("booked_count/status: %v", first)
	}
	classType := first["class_type"].(map[string]any)
	if classType["name"] != "Йога" || classType["color"] != "violet" || classType["intensity"] != "low" {
		t.Errorf("class_type = %v", classType)
	}
	trainer := first["trainer"].(map[string]any)
	if v, ok := trainer["photo_url"]; !ok || v != nil || trainer["name"] != "Соколова Марина" {
		t.Errorf("trainer = %v", trainer)
	}
	mine := first["my_booking"].(map[string]any)
	if mine["id"] != float64(501) || mine["status"] != "booked" {
		t.Errorf("my_booking = %v", mine)
	}
	if v, ok := second["my_booking"]; !ok || v != nil {
		t.Errorf("без записи my_booking должен быть null: %v", second)
	}
}

const newSessionBody = `{"class_type_id":5,"trainer_id":2,"starts_at":"2026-12-05T19:30:00+04:00","room":"  Зал 1 ","capacity":12}`

func TestCreateSessionValidation(t *testing.T) {
	srv := scheduleServer(&fakeSchedule{})
	for name, body := range map[string]string{
		"кривой json":         `{"class_type_id":`,
		"нет вида занятий":    strings.Replace(newSessionBody, `"class_type_id":5`, `"class_type_id":0`, 1),
		"нет тренера":         strings.Replace(newSessionBody, `"trainer_id":2`, `"trainer_id":0`, 1),
		"время не RFC3339":    strings.Replace(newSessionBody, "2026-12-05T19:30:00+04:00", "05.12.2026 19:30", 1),
		"пустой зал":          strings.Replace(newSessionBody, `"  Зал 1 "`, `"   "`, 1),
		"зал из 41 символа":   strings.Replace(newSessionBody, `"  Зал 1 "`, `"`+strings.Repeat("я", 41)+`"`, 1),
		"вместимость 0":       strings.Replace(newSessionBody, `"capacity":12`, `"capacity":0`, 1),
		"вместимость 101":     strings.Replace(newSessionBody, `"capacity":12`, `"capacity":101`, 1),
		"дробная вместимость": strings.Replace(newSessionBody, `"capacity":12`, `"capacity":10.5`, 1),
	} {
		t.Run(name, func(t *testing.T) {
			rec := do(srv, http.MethodPost, "/api/sessions", body, nil)
			if rec.Code != http.StatusBadRequest || errorCode(t, rec) != "validation_error" {
				t.Fatalf("статус %d, ожидали 400 validation_error", rec.Code)
			}
		})
	}
}

func TestCreateSessionSuccess(t *testing.T) {
	f := &fakeSchedule{session: repository.Session{
		ID: 200, ClassTypeID: 5, ClassTypeName: "Йога", Color: "violet", Intensity: "low",
		TrainerID: 2, TrainerName: "Соколова Марина",
		StartsAt: time.Date(2026, 12, 5, 15, 30, 0, 0, time.UTC),
		EndsAt:   time.Date(2026, 12, 5, 16, 45, 0, 0, time.UTC),
		Room:     "Зал 1", Capacity: 12, Status: "scheduled",
	}}
	rec := do(scheduleServer(f), http.MethodPost, "/api/sessions", newSessionBody, nil)
	if rec.Code != http.StatusCreated {
		t.Fatalf("статус %d, ожидали 201; тело: %s", rec.Code, rec.Body.String())
	}
	n := f.gotNew
	if n.ClassTypeID != 5 || n.TrainerID != 2 || n.Capacity != 12 || n.Room != "Зал 1" {
		t.Errorf("в репозиторий ушло: %+v", n)
	}
	if !n.StartsAt.Equal(time.Date(2026, 12, 5, 15, 30, 0, 0, time.UTC)) {
		t.Errorf("starts_at = %v", n.StartsAt)
	}
	var got map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got["id"] != float64(200) || got["starts_at"] != "2026-12-05T19:30:00+04:00" || got["my_booking"] != nil {
		t.Errorf("ответ: %v", got)
	}
}

func TestCreateSessionErrors(t *testing.T) {
	tests := []struct {
		err        error
		wantStatus int
		wantCode   string
	}{
		{repository.ErrTrainerBusy, http.StatusConflict, "trainer_busy"},
		{repository.ErrRoomBusy, http.StatusConflict, "room_busy"},
		{repository.ErrBadReference, http.StatusBadRequest, "validation_error"},
		{errors.New("база недоступна"), http.StatusInternalServerError, "internal"},
	}
	for _, tt := range tests {
		t.Run(tt.wantCode, func(t *testing.T) {
			rec := do(scheduleServer(&fakeSchedule{err: tt.err}), http.MethodPost, "/api/sessions", newSessionBody, nil)
			if rec.Code != tt.wantStatus || errorCode(t, rec) != tt.wantCode {
				t.Fatalf("статус %d, ожидали %d %s", rec.Code, tt.wantStatus, tt.wantCode)
			}
		})
	}
}

func TestCancelSession(t *testing.T) {
	f := &fakeSchedule{session: repository.Session{ID: 101, Status: "cancelled", StartsAt: time.Now(), EndsAt: time.Now()}}
	rec := do(scheduleServer(f), http.MethodPost, "/api/sessions/101/cancel", "", nil)
	if rec.Code != http.StatusOK || f.gotID != 101 {
		t.Fatalf("статус %d, id в репозитории %d; тело: %s", rec.Code, f.gotID, rec.Body.String())
	}
	var got map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got["status"] != "cancelled" {
		t.Errorf("статус занятия = %v", got["status"])
	}

	for path, err := range map[string]error{
		"/api/sessions/999/cancel": repository.ErrNotFound,
		"/api/sessions/abc/cancel": nil,
		"/api/sessions/0/cancel":   nil,
	} {
		rec := do(scheduleServer(&fakeSchedule{err: err}), http.MethodPost, path, "", nil)
		if rec.Code != http.StatusNotFound || errorCode(t, rec) != "not_found" {
			t.Errorf("%s: статус %d, ожидали 404 not_found", path, rec.Code)
		}
	}
}
