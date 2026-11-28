package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/egorka-sketch/fitness-club/internal/repository"
)

type fakeCatalog struct {
	classTypes []repository.ClassType
	trainers   []repository.Trainer
	tariffs    []repository.Tariff
	err        error
}

var _ repository.CatalogRepository = (*fakeCatalog)(nil)

func (f *fakeCatalog) ListClassTypes(context.Context) ([]repository.ClassType, error) {
	return f.classTypes, f.err
}
func (f *fakeCatalog) ListTrainers(context.Context) ([]repository.Trainer, error) {
	return f.trainers, f.err
}
func (f *fakeCatalog) ListActiveTariffs(context.Context) ([]repository.Tariff, error) {
	return f.tariffs, f.err
}

func catalogServer(c *fakeCatalog) http.Handler {
	h := NewHandler(nil, c, nil, nil, nil, nil, nil)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/class-types", h.ListClassTypes)
	mux.HandleFunc("GET /api/trainers", h.ListTrainers)
	mux.HandleFunc("GET /api/tariffs", h.ListTariffs)
	return mux
}

func getJSON(t *testing.T, srv http.Handler, path string) (int, map[string]any) {
	t.Helper()
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
	var body map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("тело не JSON: %v", err)
	}
	return rec.Code, body
}

func TestCatalogEmptyListIsArray(t *testing.T) {
	srv := catalogServer(&fakeCatalog{})
	for _, path := range []string{"/api/class-types", "/api/trainers", "/api/tariffs"} {
		code, body := getJSON(t, srv, path)
		if code != http.StatusOK {
			t.Fatalf("%s: статус %d", path, code)
		}
		items, ok := body["items"].([]any)
		if !ok || len(items) != 0 {
			t.Errorf("%s: items = %#v, ожидали []", path, body["items"])
		}
		if body["total"] != float64(0) {
			t.Errorf("%s: total = %v", path, body["total"])
		}
	}
}

func TestCatalogFields(t *testing.T) {
	limit := 12
	srv := catalogServer(&fakeCatalog{
		trainers: []repository.Trainer{{ID: 1, Name: "Тренеров Пётр", ExperienceYears: 9}},
		tariffs: []repository.Tariff{
			{ID: 1, Name: "Безлимит", Price: 5000, IsActive: true},
			{ID: 2, Name: "Стандарт", VisitsLimit: &limit, Price: 3500, IsActive: true},
		},
	})

	_, body := getJSON(t, srv, "/api/trainers")
	trainer := body["items"].([]any)[0].(map[string]any)
	if v, ok := trainer["photo_url"]; !ok || v != nil {
		t.Errorf("photo_url = %#v, ожидали null", v)
	}
	if trainer["experience_years"] != float64(9) {
		t.Errorf("experience_years = %v", trainer["experience_years"])
	}

	_, body = getJSON(t, srv, "/api/tariffs")
	tariffs := body["items"].([]any)
	if body["total"] != float64(2) {
		t.Errorf("total = %v", body["total"])
	}
	if v := tariffs[0].(map[string]any)["visits_limit"]; v != nil {
		t.Errorf("безлимит: visits_limit = %#v, ожидали null", v)
	}
	if v := tariffs[1].(map[string]any)["visits_limit"]; v != float64(12) {
		t.Errorf("visits_limit = %#v, ожидали 12", v)
	}
}

func TestCatalogRepositoryError(t *testing.T) {
	srv := catalogServer(&fakeCatalog{err: errors.New("база недоступна")})
	code, body := getJSON(t, srv, "/api/trainers")
	if code != http.StatusInternalServerError || body["code"] != "internal" {
		t.Fatalf("статус %d, тело %v", code, body)
	}
}
