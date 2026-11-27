package repository

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type CatalogRepo struct {
	pool *pgxpool.Pool
}

var _ CatalogRepository = (*CatalogRepo)(nil)

func NewCatalogRepo(pool *pgxpool.Pool) *CatalogRepo {
	return &CatalogRepo{pool: pool}
}

func (cr *CatalogRepo) ListClassTypes(ctx context.Context) ([]ClassType, error) {
	rows, err := cr.pool.Query(ctx,
		"SELECT id, name, description, duration_min, intensity, color FROM class_types ORDER BY name")
	if err != nil {
		return nil, fmt.Errorf("ошибка запроса видов занятий: %w", err)
	}
	items, err := pgx.CollectRows(rows, pgx.RowToStructByName[ClassType])
	if err != nil {
		return nil, fmt.Errorf("ошибка чтения видов занятий: %w", err)
	}
	return items, nil
}

func (cr *CatalogRepo) ListTrainers(ctx context.Context) ([]Trainer, error) {
	rows, err := cr.pool.Query(ctx,
		"SELECT id, name, specialization, bio, experience_years, photo_url FROM trainers ORDER BY name")
	if err != nil {
		return nil, fmt.Errorf("ошибка запроса тренеров: %w", err)
	}
	items, err := pgx.CollectRows(rows, pgx.RowToStructByName[Trainer])
	if err != nil {
		return nil, fmt.Errorf("ошибка чтения тренеров: %w", err)
	}
	return items, nil
}

func (cr *CatalogRepo) ListActiveTariffs(ctx context.Context) ([]Tariff, error) {
	rows, err := cr.pool.Query(ctx,
		"SELECT id, name, description, duration_days, visits_limit, price, is_active FROM tariffs WHERE is_active ORDER BY price, id")
	if err != nil {
		return nil, fmt.Errorf("ошибка запроса тарифов: %w", err)
	}
	items, err := pgx.CollectRows(rows, pgx.RowToStructByName[Tariff])
	if err != nil {
		return nil, fmt.Errorf("ошибка чтения тарифов: %w", err)
	}
	return items, nil
}
