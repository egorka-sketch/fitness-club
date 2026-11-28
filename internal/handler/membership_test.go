package handler

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"
	"time"

	"github.com/egorka-sketch/fitness-club/internal/repository"
)

type fakeMemberships struct {
	items  []repository.Membership
	bought repository.Membership
	err    error
}

var _ repository.MembershipRepository = (*fakeMemberships)(nil)

func (f *fakeMemberships) ListByUser(context.Context, int) ([]repository.Membership, error) {
	return f.items, f.err
}

func (f *fakeMemberships) Buy(context.Context, int, int, time.Time) (repository.Membership, error) {
	return f.bought, f.err
}

func membershipServer(f *fakeMemberships) http.Handler {
	h := NewHandler(nil, nil, f, nil, nil, nil, nil)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/me/memberships", h.ListMemberships)
	mux.HandleFunc("POST /api/me/memberships", h.BuyMembership)
	return mux
}

func intPtr(n int) *int { return &n }

func utcDate(y int, m time.Month, d int) time.Time {
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

func TestMembershipStatus(t *testing.T) {
	now := time.Date(2026, 11, 27, 0, 0, 0, 0, clubTZ)
	tests := []struct {
		name string
		m    repository.Membership
		want string
	}{
		{"срок вышел вчера", repository.Membership{EndDate: utcDate(2026, 11, 26), VisitsLeft: intPtr(5)}, "expired"},
		{"срок вышел и посещений нет", repository.Membership{EndDate: utcDate(2026, 11, 26), VisitsLeft: intPtr(0)}, "expired"},
		{"последний день срока", repository.Membership{EndDate: utcDate(2026, 11, 27), VisitsLeft: intPtr(1)}, "active"},
		{"последний день срока, посещений нет", repository.Membership{EndDate: utcDate(2026, 11, 27), VisitsLeft: intPtr(0)}, "used_up"},
		{"посещения исчерпаны", repository.Membership{EndDate: utcDate(2026, 12, 20), VisitsLeft: intPtr(0)}, "used_up"},
		{"активен с посещениями", repository.Membership{EndDate: utcDate(2026, 12, 20), VisitsLeft: intPtr(7)}, "active"},
		{"безлимит", repository.Membership{EndDate: utcDate(2026, 12, 20)}, "active"},
		{"безлимит, срок вышел", repository.Membership{EndDate: utcDate(2026, 11, 1)}, "expired"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := membershipStatus(tt.m, now); got != tt.want {
				t.Fatalf("статус = %q, ожидали %q", got, tt.want)
			}
		})
	}
}

func TestMembershipStatusNightInClubTZ(t *testing.T) {
	night := time.Date(2026, 11, 27, 1, 30, 0, 0, clubTZ)
	m := repository.Membership{EndDate: utcDate(2026, 11, 26), VisitsLeft: intPtr(3)}
	if got := membershipStatus(m, night); got != "expired" {
		t.Fatalf("в 01:30 по Самаре 27.11 абонемент до 26.11 уже истёк, получили %q", got)
	}
}

func TestBuyMembershipValidation(t *testing.T) {
	srv := membershipServer(&fakeMemberships{})
	for name, body := range map[string]string{
		"нет tariff_id":       `{}`,
		"нулевой тариф":       `{"tariff_id":0}`,
		"отрицательный":       `{"tariff_id":-3}`,
		"строка вместо числа": `{"tariff_id":"3"}`,
		"кривой json":         `{"tariff_id":`,
	} {
		t.Run(name, func(t *testing.T) {
			rec := do(srv, http.MethodPost, "/api/me/memberships", body, nil)
			if rec.Code != http.StatusBadRequest || errorCode(t, rec) != "validation_error" {
				t.Fatalf("статус %d, ожидали 400 validation_error", rec.Code)
			}
		})
	}
}

func TestBuyMembershipSuccess(t *testing.T) {
	limit := 12
	left := 12
	srv := membershipServer(&fakeMemberships{bought: repository.Membership{
		ID: 15, UserID: 7, UserName: "Клиентов Иван", TariffID: 3, TariffName: "Стандарт",
		VisitsLimit: &limit, DurationDays: 30, VisitsLeft: &left, Price: 3500,
		StartDate: utcDate(2026, 11, 27), EndDate: utcDate(2026, 12, 26),
		CreatedAt: time.Date(2026, 11, 27, 12, 0, 0, 0, clubTZ),
	}})

	rec := do(srv, http.MethodPost, "/api/me/memberships", `{"tariff_id":3}`, nil)
	if rec.Code != http.StatusCreated {
		t.Fatalf("статус %d, ожидали 201; тело: %s", rec.Code, rec.Body.String())
	}
	var got map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got["status"] != "active" || got["start_date"] != "2026-11-27" || got["end_date"] != "2026-12-26" {
		t.Errorf("ответ: %v", got)
	}
	if got["created_at"] != "2026-11-27T12:00:00+04:00" {
		t.Errorf("created_at = %v", got["created_at"])
	}
	user := got["user"].(map[string]any)
	tariff := got["tariff"].(map[string]any)
	if user["id"] != float64(7) || user["name"] != "Клиентов Иван" {
		t.Errorf("user = %v", user)
	}
	if tariff["name"] != "Стандарт" || tariff["visits_limit"] != float64(12) || tariff["duration_days"] != float64(30) {
		t.Errorf("tariff = %v", tariff)
	}
}

func TestBuyMembershipErrors(t *testing.T) {
	tests := []struct {
		name       string
		err        error
		wantStatus int
		wantCode   string
	}{
		{"уже есть действующий", repository.ErrHasActiveMembership, http.StatusConflict, "has_active_membership"},
		{"нет такого тарифа", repository.ErrNotFound, http.StatusNotFound, "not_found"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv := membershipServer(&fakeMemberships{err: tt.err})
			rec := do(srv, http.MethodPost, "/api/me/memberships", `{"tariff_id":3}`, nil)
			if rec.Code != tt.wantStatus || errorCode(t, rec) != tt.wantCode {
				t.Fatalf("статус %d, ожидали %d %s", rec.Code, tt.wantStatus, tt.wantCode)
			}
		})
	}
}

func TestListMemberships(t *testing.T) {
	srv := membershipServer(&fakeMemberships{})
	rec := do(srv, http.MethodGet, "/api/me/memberships", "", nil)
	var body map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if items, ok := body["items"].([]any); !ok || len(items) != 0 || body["total"] != float64(0) {
		t.Fatalf("пустой список должен быть []: %v", body)
	}

	left := 7
	srv = membershipServer(&fakeMemberships{items: []repository.Membership{
		{ID: 1, UserID: 2, TariffName: "Стандарт", VisitsLeft: &left, StartDate: utcDate(2026, 11, 17), EndDate: utcDate(2099, 1, 1)},
		{ID: 2, UserID: 2, TariffName: "Старт", StartDate: utcDate(2026, 1, 1), EndDate: utcDate(2026, 1, 30)},
	}})
	rec = do(srv, http.MethodGet, "/api/me/memberships", "", nil)
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	items := body["items"].([]any)
	if body["total"] != float64(2) || items[0].(map[string]any)["status"] != "active" || items[1].(map[string]any)["status"] != "expired" {
		t.Errorf("ответ: %v", body)
	}
	if items[0].(map[string]any)["visits_left"] != float64(7) || items[1].(map[string]any)["visits_left"] != nil {
		t.Errorf("visits_left: %v", items)
	}
}
