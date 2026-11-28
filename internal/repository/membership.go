package repository

import (
	"context"
	"errors"
	"time"
)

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

var ErrHasActiveMembership = errors.New("у клиента уже есть абонемент")

type MembershipRepository interface {
	ListByUser(ctx context.Context, userID int) ([]Membership, error)
	Buy(ctx context.Context, userID, tariffID int, today time.Time) (Membership, error)
}
