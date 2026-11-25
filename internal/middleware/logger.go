package middleware

import (
	"log"
	"net/http"
	"time"
)

// Logger пишет в лог метод, адрес и время обработки каждого запроса.
func Logger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		log.Printf("[%s] %q %v\n", r.Method, r.URL.String(), time.Since(start))
	})
}
