package auth

import "context"

// Principal — кто сделал запрос. Его кладёт в context middleware после проверки токена,
// а хендлеры достают через PrincipalFrom (как в лабе 10).
type Principal struct {
	UserID    int
	Role      string
	SessionID string
}

// Ключ — собственный неэкспортируемый тип, чтобы не пересечься с чужими ключами в context.
type ctxKey struct{}

func WithPrincipal(ctx context.Context, p Principal) context.Context {
	return context.WithValue(ctx, ctxKey{}, p)
}

func PrincipalFrom(ctx context.Context) (Principal, bool) {
	p, ok := ctx.Value(ctxKey{}).(Principal)
	return p, ok
}
