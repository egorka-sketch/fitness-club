package repository

import (
	"context"
	"errors"
	"time"
)

type Booking struct {
	ID          int
	Session     Session
	UserID      int
	UserName    string
	UserPhone   *string
	Status      string
	CreatedAt   time.Time
	CancelledAt *time.Time
}

var (
	ErrSessionUnavailable = errors.New("занятие отменено или уже началось")
	ErrAlreadyBooked      = errors.New("клиент уже записан на это занятие")
	ErrNoSeats            = errors.New("на занятии нет свободных мест")
	ErrNoActiveMembership = errors.New("нет действующего абонемента на дату занятия")
	ErrNoVisitsLeft       = errors.New("в абонементе закончились посещения")
	ErrCancelTooLate      = errors.New("до начала занятия меньше 2 часов")
)

type BookingRepository interface {
	Create(ctx context.Context, userID, sessionID int) (Booking, error)
	Cancel(ctx context.Context, userID, bookingID int) (Booking, error)
	ListByUser(ctx context.Context, userID int, scope string, limit int) ([]Booking, int, error)
}
