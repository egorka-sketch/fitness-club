package middleware

import (
	"log"
	"net/http"
)

func CSRF(next http.Handler) http.Handler {
	cop := http.NewCrossOriginProtection()
	cop.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("CSRF: отклонён %s %s (Origin: %q, Sec-Fetch-Site: %q)",
			r.Method, r.URL.Path, r.Header.Get("Origin"), r.Header.Get("Sec-Fetch-Site"))
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusForbidden)
		w.Write([]byte(`{"error":"Запрос с чужого сайта отклонён","code":"forbidden"}`))
	}))
	return cop.Handler(next)
}
