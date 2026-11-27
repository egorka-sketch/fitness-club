package repository

import "time"

type Membership struct {
	ID           int
	UserID       int
	TariffID     int
	StartDate    time.Time
	EndDate      time.Time
	VisitsLeft   *int
	Price        int
	CreatedAt    time.Time
	UserName     string
	TariffName   string
	VisitsLimit  *int
	DurationDays int
}
