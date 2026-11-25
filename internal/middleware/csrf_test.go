package middleware

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCSRF(t *testing.T) {
	h := CSRF(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	tests := []struct {
		name       string
		method     string
		headers    map[string]string
		wantStatus int
	}{
		{"свой фронт (через прокси Vite)", http.MethodPost,
			map[string]string{"Sec-Fetch-Site": "same-origin", "Origin": "http://localhost:5173"}, http.StatusOK},
		{"чужой сайт", http.MethodPost,
			map[string]string{"Sec-Fetch-Site": "cross-site", "Origin": "https://evil.example"}, http.StatusForbidden},
		{"тот же сайт, другой порт (csrfdemo из лабы 10)", http.MethodPost,
			map[string]string{"Sec-Fetch-Site": "same-site", "Origin": "http://localhost:9000"}, http.StatusForbidden},
		{"старый браузер: Origin не совпадает с Host", http.MethodPost,
			map[string]string{"Origin": "http://localhost:9000"}, http.StatusForbidden},
		{"старый браузер: Origin совпадает с Host", http.MethodPost,
			map[string]string{"Origin": "http://example.com"}, http.StatusOK},
		{"curl без заголовков браузера", http.MethodPost, nil, http.StatusOK},
		{"чтение с чужого сайта", http.MethodGet,
			map[string]string{"Sec-Fetch-Site": "cross-site", "Origin": "https://evil.example"}, http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(tt.method, "/api/auth/logout", nil)
			for k, v := range tt.headers {
				req.Header.Set(k, v)
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if rec.Code != tt.wantStatus {
				t.Fatalf("статус = %d, ожидали %d", rec.Code, tt.wantStatus)
			}
			if rec.Code == http.StatusForbidden {
				var body struct{ Error, Code string }
				if err := json.NewDecoder(rec.Body).Decode(&body); err != nil || body.Code != "forbidden" {
					t.Errorf("ожидали JSON с code forbidden, получили %q (%v)", rec.Body.String(), err)
				}
			}
		})
	}
}
