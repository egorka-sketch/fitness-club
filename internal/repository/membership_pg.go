package repository

import (
	"context"
	"errors"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"time"
)

type MembershipRepo struct {
	pool *pgxpool.Pool
}

var _ MembershipRepository = (*MembershipRepo)(nil)

func NewMembershipRepo(pool *pgxpool.Pool) *MembershipRepo {
	return &MembershipRepo{pool: pool}
}

const membershipSelect = `
SELECT m.id, m.user_id, u.name, m.tariff_id, t.name, t.visits_limit, t.duration_days,
       m.start_date, m.end_date, m.visits_left, m.price, m.created_at
FROM memberships m
JOIN users u ON u.id = m.user_id
JOIN tariffs t ON t.id = m.tariff_id`

func scanMembership(row pgx.Row) (Membership, error) {
	var m Membership
	err := row.Scan(&m.ID, &m.UserID, &m.UserName, &m.TariffID, &m.TariffName, &m.VisitsLimit, &m.DurationDays,
		&m.StartDate, &m.EndDate, &m.VisitsLeft, &m.Price, &m.CreatedAt)
	return m, err
}
func (mr *MembershipRepo) ListByUser(ctx context.Context, userID int) ([]Membership, error) {
	rows, err := mr.pool.Query(ctx, membershipSelect+" WHERE m.user_id = $1 ORDER BY m.start_date DESC, m.id DESC", userID)
	if err != nil {
		return nil, fmt.Errorf("ошибка запроса абонементов пользователя %d: %w", userID, err)
	}
	items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Membership, error) {
		return scanMembership(row)
	})
	if err != nil {
		return nil, fmt.Errorf("ошибка чтения абонементов пользователя %d: %w", userID, err)
	}
	return items, nil
}
func (mr *MembershipRepo) Buy(ctx context.Context, userID, tariffID int, today time.Time) (Membership, error) {
	start := time.Date(today.Year(), today.Month(), today.Day(), 0, 0, 0, 0, time.UTC)

	tx, err := mr.pool.Begin(ctx)
	if err != nil {
		return Membership{}, fmt.Errorf("ошибка начала транзакции покупки: %w", err)
	}
	defer tx.Rollback(ctx)

	var locked int
	err = tx.QueryRow(ctx, "SELECT 1 FROM users WHERE id = $1 FOR UPDATE", userID).Scan(&locked)
	if errors.Is(err, pgx.ErrNoRows) {
		return Membership{}, ErrNotFound
	}
	if err != nil {
		return Membership{}, fmt.Errorf("ошибка блокировки пользователя %d: %w", userID, err)
	}
	var durationDays, price int
	var visitsLimit *int
	err = tx.QueryRow(ctx,
		"SELECT duration_days, visits_limit, price FROM tariffs WHERE id = $1 AND is_active", tariffID,
	).Scan(&durationDays, &visitsLimit, &price)
	if errors.Is(err, pgx.ErrNoRows) {
		return Membership{}, ErrNotFound
	}
	if err != nil {
		return Membership{}, fmt.Errorf("ошибка получения тарифа %d: %w", tariffID, err)
	}
	var hasActive bool
	err = tx.QueryRow(ctx,
		`SELECT EXISTS (
			SELECT 1 FROM memberships
			WHERE user_id = $1 AND end_date >= $2 AND (visits_left IS NULL OR visits_left > 0))`,
		userID, start,
	).Scan(&hasActive)
	if err != nil {
		return Membership{}, fmt.Errorf("ошибка проверки действующего абонемента: %w", err)
	}
	if hasActive {
		return Membership{}, ErrHasActiveMembership
	}
	var id int
	err = tx.QueryRow(ctx,
		`INSERT INTO memberships (user_id, tariff_id, start_date, end_date, visits_left, price)
		 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		userID, tariffID, start, start.AddDate(0, 0, durationDays-1), visitsLimit, price,
	).Scan(&id)
	if err != nil {
		return Membership{}, fmt.Errorf("ошибка создания абонемента: %w", err)
	}

	m, err := scanMembership(tx.QueryRow(ctx, membershipSelect+" WHERE m.id = $1", id))
	if err != nil {
		return Membership{}, fmt.Errorf("ошибка чтения нового абонемента %d: %w", id, err)
	}
	if err := tx.Commit(ctx); err != nil {
		return Membership{}, fmt.Errorf("ошибка фиксации покупки: %w", err)
	}
	return m, nil
}
