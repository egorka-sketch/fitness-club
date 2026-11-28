package repository

import (
	"context"
	"errors"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const sessionSelect = `
SELECT s.id, ct.id, ct.name, ct.color, ct.intensity, t.id, t.name, t.photo_url,
       s.starts_at, s.ends_at, s.room, s.capacity,
       (SELECT count(*) FROM bookings b WHERE b.session_id = s.id AND b.status = 'booked'),
       s.status, mb.id
FROM sessions s
JOIN class_types ct ON ct.id = s.class_type_id
JOIN trainers t ON t.id = s.trainer_id
LEFT JOIN bookings mb ON mb.session_id = s.id AND mb.user_id = $1 AND mb.status = 'booked'`

type SessionRepo struct {
	pool *pgxpool.Pool
}

var _ SessionRepository = (*SessionRepo)(nil)

func NewSessionRepo(pool *pgxpool.Pool) *SessionRepo {
	return &SessionRepo{pool: pool}
}
func scanSession(row pgx.Row) (Session, error) {
	var s Session
	err := row.Scan(&s.ID, &s.ClassTypeID, &s.ClassTypeName, &s.Color, &s.Intensity,
		&s.TrainerID, &s.TrainerName, &s.PhotoURL, &s.StartsAt, &s.EndsAt, &s.Room, &s.Capacity,
		&s.BookedCount, &s.Status, &s.MyBookingID)
	return s, err
}
func (sr *SessionRepo) List(ctx context.Context, f SessionFilter) ([]Session, error) {
	rows, err := sr.pool.Query(ctx, sessionSelect+`
WHERE s.starts_at >= $2 AND s.starts_at < $3
  AND ($4::int IS NULL OR s.class_type_id = $4)
  AND ($5::int IS NULL OR s.trainer_id = $5)
  AND ($6 OR s.status = 'scheduled')
ORDER BY s.starts_at, s.id`,
		f.ViewerID, f.From, f.To, f.ClassTypeID, f.TrainerID, f.IncludeCancelled)
	if err != nil {
		return nil, fmt.Errorf("ошибка запроса расписания: %w", err)
	}
	items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Session, error) {
		return scanSession(row)
	})
	if err != nil {
		return nil, fmt.Errorf("ошибка чтения расписания: %w", err)
	}
	return items, nil
}

type rowQuerier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func getSession(ctx context.Context, q rowQuerier, id, viewerID int) (Session, error) {
	s, err := scanSession(q.QueryRow(ctx, sessionSelect+" WHERE s.id = $2", viewerID, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return Session{}, ErrNotFound
	}
	if err != nil {
		return Session{}, fmt.Errorf("ошибка получения занятия %d: %w", id, err)
	}
	return s, nil
}
func (sr *SessionRepo) Create(ctx context.Context, n NewSession) (Session, error) {
	var id int
	err := sr.pool.QueryRow(ctx,
		`INSERT INTO sessions (class_type_id, trainer_id, starts_at, ends_at, room, capacity)
		 SELECT $1::int, $2::int, $3::timestamptz, $3::timestamptz + make_interval(mins => ct.duration_min), $4::text, $5::int
		 FROM class_types ct WHERE ct.id = $1::int
		 RETURNING id`,
		n.ClassTypeID, n.TrainerID, n.StartsAt, n.Room, n.Capacity,
	).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Session{}, ErrBadReference
	}
	if err != nil {
		var pgerr *pgconn.PgError
		if errors.As(err, &pgerr) {
			if pgerr.Code == "23503" {
				return Session{}, ErrBadReference
			}
			if pgerr.Code == "23P01" && pgerr.ConstraintName == "sessions_trainer_no_overlap" {
				return Session{}, ErrTrainerBusy
			}
			if pgerr.Code == "23P01" && pgerr.ConstraintName == "sessions_room_no_overlap" {
				return Session{}, ErrRoomBusy
			}
		}
		return Session{}, fmt.Errorf("ошибка создания занятия: %w", err)
	}
	return getSession(ctx, sr.pool, id, 0)
}
func (sr *SessionRepo) Cancel(ctx context.Context, id int) (Session, error) {
	tx, err := sr.pool.Begin(ctx)
	if err != nil {
		return Session{}, fmt.Errorf("ошибка начала транзакции отмены занятия: %w", err)
	}
	defer tx.Rollback(ctx)

	tag, err := tx.Exec(ctx, `UPDATE sessions SET status = 'cancelled' WHERE id = $1`, id)
	if err != nil {
		return Session{}, fmt.Errorf("ошибка отмены занятия %d: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return Session{}, ErrNotFound
	}
	_, err = tx.Exec(ctx,
		`UPDATE memberships m SET visits_left = m.visits_left + 1
		 FROM bookings b
		 WHERE b.session_id = $1 AND b.status = 'booked' AND m.id = b.membership_id AND m.visits_left IS NOT NULL`, id)
	if err != nil {
		return Session{}, fmt.Errorf("ошибка возврата посещений: %w", err)
	}
	_, err = tx.Exec(ctx,
		`UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE session_id = $1 AND status = 'booked'`, id)
	if err != nil {
		return Session{}, fmt.Errorf("ошибка отмены записей занятия: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return Session{}, fmt.Errorf("ошибка фиксации отмены занятия: %w", err)
	}
	return getSession(ctx, sr.pool, id, 0)
}
