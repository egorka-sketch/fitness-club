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
	h := handler.NewHandler(repository.NewUserRepo(pool), repository.NewCatalogRepo(pool), repository.NewMembershipRepo(pool), repository.NewSessionRepo(pool), repository.NewBookingRepo(pool), sessions, jm)

	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/auth/register", h.Register)
	mux.HandleFunc("POST /api/auth/login", h.Login)
	mux.HandleFunc("POST /api/auth/logout", auth.Optional(jm, sessions, h.Logout))
	mux.HandleFunc("GET /api/auth/me", auth.RequireAuth(jm, sessions, h.Me))

	mux.HandleFunc("GET /api/class-types", h.ListClassTypes)
	mux.HandleFunc("GET /api/trainers", h.ListTrainers)
	mux.HandleFunc("GET /api/tariffs", h.ListTariffs)
	mux.HandleFunc("GET /api/me/memberships", auth.RequireAuth(jm, sessions, auth.RequireRole("client", h.ListMemberships)))
	mux.HandleFunc("POST /api/me/memberships", auth.RequireAuth(jm, sessions, auth.RequireRole("client", h.BuyMembership)))
	mux.HandleFunc("GET /api/sessions", auth.Optional(jm, sessions, h.ListSessions))
	mux.HandleFunc("POST /api/sessions/{id}/bookings", auth.RequireAuth(jm, sessions, auth.RequireRole("client", h.CreateBooking)))
	mux.HandleFunc("POST /api/bookings/{id}/cancel", auth.RequireAuth(jm, sessions, auth.RequireRole("client", h.CancelBooking)))
	mux.HandleFunc("GET /api/me/bookings", auth.RequireAuth(jm, sessions, auth.RequireRole("client", h.ListMyBookings)))
	mux.HandleFunc("POST /api/sessions", auth.RequireAuth(jm, sessions, auth.RequireRole("admin", h.CreateSession)))
	mux.HandleFunc("POST /api/sessions/{id}/cancel", auth.RequireAuth(jm, sessions, auth.RequireRole("admin", h.CancelSession)))

	server := &http.Server{
		Addr:              addr,
		Handler:           middleware.Logger(middleware.CSRF(mux)),
		ReadHeaderTimeout: 5 * time.Second,
	}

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
