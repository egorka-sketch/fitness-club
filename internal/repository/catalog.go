package repository

import "context"

type Trainer struct {
	ID              int     `json:"id" db:"id"`
	Name            string  `json:"name" db:"name"`
	Specialization  string  `json:"specialization" db:"specialization"`
	Bio             string  `json:"bio" db:"bio"`
	ExperienceYears int     `json:"experience_years" db:"experience_years"`
	PhotoURL        *string `json:"photo_url" db:"photo_url"`
}

type ClassType struct {
	ID          int    `json:"id" db:"id"`
	Name        string `json:"name" db:"name"`
	Description string `json:"description" db:"description"`
	DurationMin int    `json:"duration_min" db:"duration_min"`
	Intensity   string `json:"intensity" db:"intensity"`
	Color       string `json:"color" db:"color"`
}

type Tariff struct {
	ID           int    `json:"id" db:"id"`
	Name         string `json:"name" db:"name"`
	Description  string `json:"description" db:"description"`
	DurationDays int    `json:"duration_days" db:"duration_days"`
	VisitsLimit  *int   `json:"visits_limit" db:"visits_limit"`
	Price        int    `json:"price" db:"price"`
	IsActive     bool   `json:"is_active" db:"is_active"`
}

type CatalogRepository interface {
	ListClassTypes(ctx context.Context) ([]ClassType, error)
	ListTrainers(ctx context.Context) ([]Trainer, error)
	ListActiveTariffs(ctx context.Context) ([]Tariff, error)
}
