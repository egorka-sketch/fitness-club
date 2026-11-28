package handler

import (
	"encoding/json"
	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/repository"
	"net/http"
	"time"
)

type MembershipUserResp struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

type MembershipTariffResp struct {
	ID           int    `json:"id"`
	Name         string `json:"name"`
	VisitsLimit  *int   `json:"visits_limit"`
	DurationDays int    `json:"duration_days"`
}

type MembershipResponse struct {
	ID         int                  `json:"id"`
	User       MembershipUserResp   `json:"user"`
	Tariff     MembershipTariffResp `json:"tariff"`
	StartDate  string               `json:"start_date"`
	EndDate    string               `json:"end_date"`
	VisitsLeft *int                 `json:"visits_left"`
	Status     string               `json:"status"`
	Price      int                  `json:"price"`
	CreatedAt  string               `json:"created_at"`
}

type BuyMembershipRequest struct {
	TariffID int `json:"tariff_id"`
}

func dateOnly(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC)
}

func membershipStatus(m repository.Membership, today time.Time) string {
	if dateOnly(m.EndDate).Before(dateOnly(today)) {
		return "expired"
	}
	if m.VisitsLeft != nil && *m.VisitsLeft == 0 {
		return "used_up"
	}
	return "active"
}
func toMembershipResp(m repository.Membership, today time.Time) MembershipResponse {
	return MembershipResponse{
		ID:   m.ID,
		User: MembershipUserResp{ID: m.UserID, Name: m.UserName},
		Tariff: MembershipTariffResp{
			ID:           m.TariffID,
			Name:         m.TariffName,
			VisitsLimit:  m.VisitsLimit,
			DurationDays: m.DurationDays,
		},
		StartDate:  m.StartDate.Format(time.DateOnly),
		EndDate:    m.EndDate.Format(time.DateOnly),
		VisitsLeft: m.VisitsLeft,
		Status:     membershipStatus(m, today),
		Price:      m.Price,
		CreatedAt:  m.CreatedAt.In(clubTZ).Format(time.RFC3339),
	}
}
func (h *Handler) ListMemberships(w http.ResponseWriter, r *http.Request) {
	p, _ := auth.PrincipalFrom(r.Context())
	items, err := h.memberships.ListByUser(r.Context(), p.UserID)
	if err != nil {
		handleError(w, err)
		return
	}
	now := today()
	resp := make([]MembershipResponse, 0, len(items))
	for _, m := range items {
		resp = append(resp, toMembershipResp(m, now))
	}
	writeList(w, resp)
}
func (h *Handler) BuyMembership(w http.ResponseWriter, r *http.Request) {
	var req BuyMembershipRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		handleError(w, ValErrors{Msg: "некорректный json"})
		return
	}
	if req.TariffID < 1 {
		handleError(w, ValErrors{Msg: "укажите тариф"})
		return
	}
	p, _ := auth.PrincipalFrom(r.Context())
	now := today()
	m, err := h.memberships.Buy(r.Context(), p.UserID, req.TariffID, now)
	if err != nil {
		handleError(w, err)
		return
	}
	writeJson(w, http.StatusCreated, toMembershipResp(m, now))
}
