package middleware

import (
	"log"
	"net/http"
)

// CSRF — защита от подделки межсайтовых запросов, перенесена из лабы 10.
//
// Браузер сам прикладывает cookie с JWT к каждому запросу на наш адрес, в том числе
// к запросу, который отправила чужая страница (лаба 10, csrfdemo). SameSite=Lax спасает
// не всегда: страница с другого порта или поддомена считается тем же «сайтом».
//
// http.CrossOriginProtection (Go 1.25) пропускает GET, HEAD и OPTIONS, а изменяющие запросы
// (POST и т.д.) проверяет по заголовкам, которые браузер ставит сам и которые скрипт подделать не может:
//   - Sec-Fetch-Site: same-origin или none — свой запрос, пропускаем; same-site, cross-site — отказ;
//   - если Sec-Fetch-Site нет (старый браузер), сравнивает Origin с Host;
//   - нет ни того, ни другого — это не браузер (curl, тесты), пропускаем: cookie жертвы у него нет.
//
// Фронт ходит на тот же адрес (в разработке через прокси Vite), поэтому его запросы проходят.
func CSRF(next http.Handler) http.Handler {
	cop := http.NewCrossOriginProtection()
	cop.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("CSRF: отклонён %s %s (Origin: %q, Sec-Fetch-Site: %q)",
			r.Method, r.URL.Path, r.Header.Get("Origin"), r.Header.Get("Sec-Fetch-Site"))
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusForbidden)
		w.Write([]byte(`{"error":"Запрос с чужого сайта отклонён","code":"forbidden"}`))
	}))
	return cop.Handler(next)
}
