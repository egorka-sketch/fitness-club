package repository

import (
	"context"
	"errors"
	"time"
)

type Session struct {
	ID            int
	ClassTypeID   int
	ClassTypeName string
	Color         string
	Intensity     string
	TrainerID     int
	TrainerName   string
	PhotoURL      *string
	StartsAt      time.Time
	EndsAt        time.Time
	Room          string
	Capacity      int
	BookedCount   int
	Status        string
	MyBookingID   *int
}

type SessionFilter struct {
	From             time.Time
	To               time.Time
	ClassTypeID      *int
	TrainerID        *int
	IncludeCancelled bool
	ViewerID         int
}

type SessionRepository interface {
	List(ctx context.Context, f SessionFilter) ([]Session, error)
	Create(ctx context.Context, s NewSession) (Session, error)
	Cancel(ctx context.Context, id int) (Session, error)
}
type NewSession struct {
	ClassTypeID int
	TrainerID   int
	StartsAt    time.Time
	Room        string
	Capacity    int
}

var (
	ErrTrainerBusy  = errors.New("у тренера в это время другое занятие")
	ErrRoomBusy     = errors.New("зал в это время занят")
	ErrBadReference = errors.New("вид занятия или тренер не найден")
)
