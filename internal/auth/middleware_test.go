package auth

import (
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

var testSecret = []byte("test-secret-test-secret-test-sec")

// login делает то же, что startSession в хендлере: сессия + JWT с её id в jti
func login(t *testing.T, jm *JWTManager, store *SessionStore, userID int, role string) (token, sid string) {
	t.Helper()
	sid, err := store.Create(userID, role)
	if err != nil {
		t.Fatal(err)
	}
	token, err = jm.Issue(userID, role, sid)
	if err != nil {
		t.Fatal(err)
	}
	return token, sid
}

func TestRequireRoleAndOptional(t *testing.T) {
	jm := NewJWTManager(testSecret, SessionTTL)
	store := NewSessionStore()
	clientToken, _ := login(t, jm, store, 7, "client")
	adminToken, _ := login(t, jm, store, 1, "admin")

	adminOnly := RequireAuth(jm, store, RequireRole("admin", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	// Optional ничего не запрещает, а только сообщает, кто пришёл
	whoAmI := Optional(jm, store, func(w http.ResponseWriter, r *http.Request) {
		if p, ok := PrincipalFrom(r.Context()); ok {
			w.Write([]byte(p.Role))
			return
		}
		w.Write([]byte("guest"))
	})

	tests := []struct {
		name       string
		handler    http.HandlerFunc
		token      string
		wantStatus int
		wantBody   string
	}{
		{"админ на админском маршруте", adminOnly, adminToken, http.StatusOK, ""},
		{"клиент на админском маршруте", adminOnly, clientToken, http.StatusForbidden, ""},
		{"гость на админском маршруте", adminOnly, "", http.StatusUnauthorized, ""},
		{"мусор вместо токена", adminOnly, "bad", http.StatusUnauthorized, ""},
		{"Optional: клиент", whoAmI, clientToken, http.StatusOK, "client"},
		{"Optional: гость", whoAmI, "", http.StatusOK, "guest"},
		{"Optional: недействительный токен", whoAmI, "bad", http.StatusOK, "guest"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			if tt.token != "" {
				req.AddCookie(&http.Cookie{Name: CookieName, Value: tt.token})
			}
			rec := httptest.NewRecorder()
			tt.handler(rec, req)
			if rec.Code != tt.wantStatus {
				t.Fatalf("статус = %d, ожидали %d", rec.Code, tt.wantStatus)
			}
			if tt.wantBody != "" && rec.Body.String() != tt.wantBody {
				t.Errorf("тело = %q, ожидали %q", rec.Body.String(), tt.wantBody)
			}
		})
	}
}

// Главное отличие от «чистого» JWT: после удаления сессии правильно подписанный токен
// с ещё не истёкшим сроком перестаёт работать
func TestRevokedSession(t *testing.T) {
	jm := NewJWTManager(testSecret, SessionTTL)
	store := NewSessionStore()
	token, sid := login(t, jm, store, 7, "client")

	var got Principal
	me := RequireAuth(jm, store, func(w http.ResponseWriter, r *http.Request) {
		got, _ = PrincipalFrom(r.Context())
	})
	call := func() int {
		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.AddCookie(&http.Cookie{Name: CookieName, Value: token})
		rec := httptest.NewRecorder()
		me(rec, req)
		return rec.Code
	}

	if code := call(); code != http.StatusOK {
		t.Fatalf("до выхода: статус %d, ожидали 200", code)
	}
	if got != (Principal{UserID: 7, Role: "client", SessionID: sid}) {
		t.Errorf("Principal = %+v", got)
	}
	store.Delete(sid)
	if code := call(); code != http.StatusUnauthorized {
		t.Fatalf("после удаления сессии: статус %d, ожидали 401", code)
	}
}

func TestJWTParse(t *testing.T) {
	jm := NewJWTManager(testSecret, SessionTTL)
	good, err := jm.Issue(7, "client", "sid-1")
	if err != nil {
		t.Fatal(err)
	}
	claims, err := jm.Parse(good)
	if err != nil {
		t.Fatalf("свой токен не прошёл проверку: %v", err)
	}
	if claims.Subject != "7" || claims.Role != "client" || claims.ID != "sid-1" {
		t.Errorf("claims = %+v", claims)
	}

	other, _ := NewJWTManager([]byte("another-secret-another-secret-12"), SessionTTL).Issue(7, "client", "sid-1")
	expired, _ := NewJWTManager(testSecret, -time.Minute).Issue(7, "client", "sid-1")
	none, _ := jwt.NewWithClaims(jwt.SigningMethodNone, Claims{Role: "admin"}).
		SignedString(jwt.UnsafeAllowNoneSignatureType)
	hs512, _ := jwt.NewWithClaims(jwt.SigningMethodHS512, Claims{Role: "admin",
		RegisteredClaims: jwt.RegisteredClaims{ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour))}}).
		SignedString(testSecret)

	// Подменяем payload (role: client → admin), подпись оставляем старую
	parts := strings.Split(good, ".")
	payload, _ := base64.RawURLEncoding.DecodeString(parts[1])
	parts[1] = base64.RawURLEncoding.EncodeToString([]byte(strings.Replace(string(payload), `"client"`, `"admin"`, 1)))
	tampered := strings.Join(parts, ".")

	for name, token := range map[string]string{
		"чужой секрет":    other,
		"истёк срок":      expired,
		"alg none":        none,
		"другой алгоритм": hs512,
		"подменили роль":  tampered,
		"не JWT":          "not-a-jwt",
		"пустая строка":   "",
	} {
		t.Run(name, func(t *testing.T) {
			if _, err := jm.Parse(token); err != ErrInvalidToken {
				t.Fatalf("ожидали ErrInvalidToken, получили %v", err)
			}
		})
	}
}

func TestSessionStoreExpired(t *testing.T) {
	store := NewSessionStore()
	token, _ := store.Create(1, "client")
	// Просроченную сессию проще всего получить, поправив её прямо в хранилище
	s := store.sessions[token]
	s.Expires = s.Expires.Add(-2 * SessionTTL)
	store.sessions[token] = s
	if _, ok := store.Get(token); ok {
		t.Fatal("просроченная сессия не должна находиться")
	}
}
