package repository

import (
	"context"
	"errors"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"time"
)

type BookingRepo struct {
	pool *pgxpool.Pool
}

var _ BookingRepository = (*BookingRepo)(nil)

func NewBookingRepo(pool *pgxpool.Pool) *BookingRepo {
	return &BookingRepo{pool: pool}
}

const bookingSelect = `
SELECT b.id, b.session_id, b.user_id, u.name, u.phone, b.status, b.created_at, b.cancelled_at
FROM bookings b
JOIN users u ON u.id = b.user_id`

func getBooking(ctx context.Context, q rowQuerier, id int) (Booking, error) {
	var b Booking
	var sessionID int
	err := q.QueryRow(ctx, bookingSelect+" WHERE b.id = $1", id).
		Scan(&b.ID, &sessionID, &b.UserID, &b.UserName, &b.UserPhone, &b.Status, &b.CreatedAt, &b.CancelledAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, ErrNotFound
	}
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка получения записи %d: %w", id, err)
	}
	b.Session, err = getSession(ctx, q, sessionID, b.UserID)
	if err != nil {
		return Booking{}, err
	}
	return b, nil
}
func (br *BookingRepo) Create(ctx context.Context, userID, sessionID int) (Booking, error) {
	tx, err := br.pool.Begin(ctx)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка начала транзакции записи: %w", err)
	}
	defer tx.Rollback(ctx)

	var status string
	var capacity int
	var started bool
	var sessionDate time.Time
	err = tx.QueryRow(ctx,
		`SELECT status, capacity, starts_at <= now(), (starts_at AT TIME ZONE 'Europe/Samara')::date
		 FROM sessions WHERE id = $1 FOR UPDATE`, sessionID,
	).Scan(&status, &capacity, &started, &sessionDate)
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, ErrNotFound
	}
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка получения занятия %d: %w", sessionID, err)
	}
	if status != "scheduled" || started {
		return Booking{}, ErrSessionUnavailable
	}
	var already bool
	err = tx.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM bookings WHERE session_id = $1 AND user_id = $2 AND status = 'booked')`,
		sessionID, userID,
	).Scan(&already)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка проверки существующей записи: %w", err)
	}
	if already {
		return Booking{}, ErrAlreadyBooked
	}

	var booked int
	err = tx.QueryRow(ctx,
		`SELECT count(*) FROM bookings WHERE session_id = $1 AND status = 'booked'`, sessionID,
	).Scan(&booked)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка подсчёта записей: %w", err)
	}
	if booked >= capacity {
		return Booking{}, ErrNoSeats
	}
	type candidate struct {
		ID         int  `db:"id"`
		VisitsLeft *int `db:"visits_left"`
	}
	rows, err := tx.Query(ctx,
		`SELECT id, visits_left FROM memberships
		 WHERE user_id = $1 AND start_date <= $2 AND end_date >= $2
		 ORDER BY end_date, id
		 FOR UPDATE`, userID, sessionDate)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка поиска абонементов: %w", err)
	}
	candidates, err := pgx.CollectRows(rows, pgx.RowToStructByName[candidate])
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка чтения абонементов: %w", err)
	}
	if len(candidates) == 0 {
		return Booking{}, ErrNoActiveMembership
	}

	chosen := -1
	for i, c := range candidates {
		if c.VisitsLeft == nil || *c.VisitsLeft > 0 {
			chosen = i
			break
		}
	}
	if chosen < 0 {
		return Booking{}, ErrNoVisitsLeft
	}
	m := candidates[chosen]
	if m.VisitsLeft != nil {
		_, err = tx.Exec(ctx,
			`UPDATE memberships SET visits_left = visits_left - 1 WHERE id = $1 AND visits_left IS NOT NULL`, m.ID)
		if err != nil {
			return Booking{}, fmt.Errorf("ошибка списания посещения: %w", err)
		}
	}

	var id int
	err = tx.QueryRow(ctx,
		`INSERT INTO bookings (session_id, user_id, membership_id) VALUES ($1, $2, $3) RETURNING id`,
		sessionID, userID, m.ID,
	).Scan(&id)
	if err != nil {
		var pgerr *pgconn.PgError
		if errors.As(err, &pgerr) && pgerr.Code == "23505" {
			return Booking{}, ErrAlreadyBooked
		}
		return Booking{}, fmt.Errorf("ошибка создания записи: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return Booking{}, fmt.Errorf("ошибка фиксации записи: %w", err)
	}
	return getBooking(ctx, br.pool, id)
}
func (br *BookingRepo) Cancel(ctx context.Context, userID, bookingID int) (Booking, error) {
	tx, err := br.pool.Begin(ctx)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка начала транзакции отмены: %w", err)
	}
	defer tx.Rollback(ctx)

	var status string
	var membershipID int
	var tooLate bool
	err = tx.QueryRow(ctx,
		`SELECT b.status, b.membership_id, s.starts_at - interval '2 hours' < now()
		 FROM bookings b
		 JOIN sessions s ON s.id = b.session_id
		 WHERE b.id = $1 AND b.user_id = $2
		 FOR UPDATE OF b`, bookingID, userID,
	).Scan(&status, &membershipID, &tooLate)
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, ErrNotFound
	}
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка получения записи %d: %w", bookingID, err)
	}
	if status == "cancelled" {
		return getBooking(ctx, tx, bookingID)
	}
	if tooLate {
		return Booking{}, ErrCancelTooLate
	}

	_, err = tx.Exec(ctx, `UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE id = $1`, bookingID)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка отмены записи: %w", err)
	}
	_, err = tx.Exec(ctx,
		`UPDATE memberships SET visits_left = visits_left + 1 WHERE id = $1 AND visits_left IS NOT NULL`, membershipID)
	if err != nil {
		return Booking{}, fmt.Errorf("ошибка возврата посещения: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return Booking{}, fmt.Errorf("ошибка фиксации отмены: %w", err)
	}
	return getBooking(ctx, br.pool, bookingID)
}
func (br *BookingRepo) ListByUser(ctx context.Context, userID int, scope string, limit int) ([]Booking, int, error) {
	var cond, order string
	switch scope {
	case "upcoming":
		cond, order = "s.ends_at > now()", "s.starts_at, b.id"
	case "past":
		cond, order = "s.ends_at <= now()", "s.starts_at DESC, b.id DESC"
	default:
		return nil, 0, fmt.Errorf("неизвестный scope %q", scope)
	}
	from := ` FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE b.user_id = $1 AND ` + cond

	var total int
	if err := br.pool.QueryRow(ctx, "SELECT count(*)"+from, userID).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("ошибка подсчёта записей пользователя %d: %w", userID, err)
	}
	rows, err := br.pool.Query(ctx, "SELECT b.id"+from+" ORDER BY "+order+" LIMIT $2", userID, limit)
	if err != nil {
		return nil, 0, fmt.Errorf("ошибка запроса записей пользователя %d: %w", userID, err)
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return nil, 0, fmt.Errorf("ошибка чтения записей пользователя %d: %w", userID, err)
	}

	items := make([]Booking, 0, len(ids))
	for _, id := range ids {
		b, err := getBooking(ctx, br.pool, id)
		if err != nil {
			return nil, 0, err
		}
		items = append(items, b)
	}
	return items, total, nil
}
