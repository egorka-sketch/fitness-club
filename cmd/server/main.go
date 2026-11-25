package main

import (
	"context"
	"crypto/rand"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/egorka-sketch/fitness-club/internal/auth"
	"github.com/egorka-sketch/fitness-club/internal/handler"
	"github.com/egorka-sketch/fitness-club/internal/middleware"
	"github.com/egorka-sketch/fitness-club/internal/repository"
)

func main() {
	dsn := os.Getenv("DSN")
	if dsn == "" {
		dsn = "postgres://fitness:fitness@localhost:5433/fitness?sslmode=disable"
	}
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = ":8080"
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := repository.NewPool(ctx, dsn)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	secret, err := jwtSecret()
	if err != nil {
		log.Fatal(err)
	}
	jm := auth.NewJWTManager(secret, auth.SessionTTL)
	sessions := auth.NewSessionStore()
	h := handler.NewHandler(repository.NewUserRepo(pool), sessions, jm)

	mux := http.NewServeMux()
	// Авторизация (docs/api.md, 5.1) — перенесена из лаб 9 и 10
	mux.HandleFunc("POST /api/auth/register", h.Register)
	mux.HandleFunc("POST /api/auth/login", h.Login)
	mux.HandleFunc("POST /api/auth/logout", auth.Optional(jm, sessions, h.Logout))
	mux.HandleFunc("GET /api/auth/me", auth.RequireAuth(jm, sessions, h.Me))

	// Остальные эндпоинты из docs/api.md и чем их закрывать:
	//   GET  /api/class-types, /api/trainers, /api/tariffs     — без проверки
	//   GET  /api/sessions                                     — auth.Optional(jm, sessions, ...) для my_booking
	//   POST /api/sessions, /api/sessions/{id}/cancel          — auth.RequireAuth(jm, sessions, auth.RequireRole("admin", ...))
	//   POST /api/sessions/{id}/bookings, /api/bookings/{id}/cancel,
	//   GET  /api/me/bookings, GET и POST /api/me/memberships  — auth.RequireAuth(jm, sessions, auth.RequireRole("client", ...))

	server := &http.Server{
		Addr: addr,
		// Logger снаружи, чтобы в лог попадали и запросы, отклонённые защитой от CSRF
		Handler:           middleware.Logger(middleware.CSRF(mux)),
		ReadHeaderTimeout: 5 * time.Second,
	}

	// graceful shutdown, как в лабе 7: по Ctrl+C даём текущим запросам до 5 секунд завершиться
	var wg sync.WaitGroup
	wg.Go(func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			log.Println("ошибка остановки сервера:", err)
		}
	})

	log.Println("сервер запущен на", addr)
	err = server.ListenAndServe()
	if errors.Is(ctx.Err(), context.Canceled) {
		wg.Wait()
		log.Println("сервер остановлен")
		return
	}
	if err != nil {
		log.Fatal(err)
	}
}

// jwtSecret — ключ подписи JWT из переменной окружения JWT_SECRET, как в лабе 10.
// Если она не задана, генерируем случайный ключ на 32 байта (256 бит, по размеру HS256).
// Это ничего не ломает: после перезапуска сервера старые токены всё равно недействительны,
// потому что сессии хранятся в памяти и пропадают.
func jwtSecret() ([]byte, error) {
	if s := os.Getenv("JWT_SECRET"); s != "" {
		if len(s) < 32 {
			log.Println("JWT_SECRET короче 32 символов — лучше взять длиннее, например: openssl rand -hex 32")
		}
		return []byte(s), nil
	}
	secret := make([]byte, 32)
	if _, err := rand.Read(secret); err != nil {
		return nil, err
	}
	log.Println("JWT_SECRET не задан, сгенерирован случайный секрет")
	return secret, nil
}
