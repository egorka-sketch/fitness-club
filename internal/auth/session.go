package auth

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

// SessionTTL — сколько живёт сессия входа. Столько же живут JWT и cookie.
const SessionTTL = 24 * time.Hour

// Session — сессия входа (не путать с занятием в расписании).
type Session struct {
	UserID  int
	Role    string
	Expires time.Time
}

// SessionStore хранит сессии в памяти сервера, как в лабах 9 и 10.
// Ключ — случайный id сессии, он же jti в JWT. Сам JWT сервер не хранит:
// удаление сессии (выход) делает её токен недействительным раньше срока.
// После перезапуска сервера все сессии пропадают и нужно войти заново.
type SessionStore struct {
	mu       sync.RWMutex
	sessions map[string]Session
}

func NewSessionStore() *SessionStore {
	return &SessionStore{
		sessions: make(map[string]Session),
	}
}

// Create создаёт сессию и возвращает её id (32 случайных байта в hex).
func (s *SessionStore) Create(userID int, role string) (string, error) {
	b := make([]byte, 32)
	_, err := rand.Read(b)
	if err != nil {
		return "", err
	}
	token := hex.EncodeToString(b)
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sessions[token] = Session{
		UserID:  userID,
		Role:    role,
		Expires: time.Now().Add(SessionTTL),
	}
	return token, nil
}

func (s *SessionStore) Get(token string) (Session, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	session, ok := s.sessions[token]
	if !ok || time.Now().After(session.Expires) {
		return Session{}, false
	}
	return session, ok
}

func (s *SessionStore) Delete(token string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.sessions, token)
}
