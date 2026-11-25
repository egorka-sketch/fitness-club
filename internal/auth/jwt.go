package auth

import (
	"errors"
	"strconv"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// JWT перенесён из лабы 10. Токен подписан HMAC-SHA256 (HS256) секретом сервера,
// поэтому подделать или поменять в нём роль без секрета нельзя.
// В поле jti (ID) лежит идентификатор сессии из SessionStore: по нему токен можно отозвать
// при выходе, хотя сам JWT до конца срока остаётся «правильно подписанным».

var ErrInvalidToken = errors.New("недействительный токен")

type Claims struct {
	Role string `json:"role"`
	jwt.RegisteredClaims
}

type JWTManager struct {
	secret []byte
	ttl    time.Duration
}

func NewJWTManager(secret []byte, ttl time.Duration) *JWTManager {
	return &JWTManager{secret: secret, ttl: ttl}
}

// Issue выпускает токен: sub — id пользователя, jti — id сессии, exp — через ttl.
func (m *JWTManager) Issue(userID int, role, sid string) (string, error) {
	now := time.Now()
	claims := Claims{
		Role: role,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   strconv.Itoa(userID),
			ID:        sid,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(m.ttl)),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(m.secret)
}

// Parse проверяет подпись и срок. Разрешён только HS256: токен с alg "none"
// или с другим алгоритмом отклоняется, даже если он «правильно» собран.
func (m *JWTManager) Parse(tokenString string) (*Claims, error) {
	claims := &Claims{}
	_, err := jwt.ParseWithClaims(tokenString, claims,
		func(*jwt.Token) (any, error) { return m.secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithExpirationRequired(),
	)
	if err != nil {
		return nil, ErrInvalidToken
	}
	return claims, nil
}
