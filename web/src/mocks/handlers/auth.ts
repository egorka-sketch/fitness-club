import { http, HttpResponse } from 'msw/http'
import { checkCredentials, createUser, requireUser, setCurrentUser, toUser } from '../db'
import { handle, noContent, readJson } from '../http'
import * as v from '../validate'

// api.md, раздел 5
export const authHandlers = [
  // Регистрация всегда создаёт клиента (правило 7) и сразу «входит»
  http.post(
    '/api/auth/register',
    handle(async ({ request }) => {
      const body = v.asObject(await readJson(request))
      const user = createUser({
        name: v.text(body, 'name', 'ФИО', 120),
        email: v.email(body),
        phone: v.phone(body),
        birth_day: v.date(body, 'birth_day', 'Дата рождения'),
        password: v.password(body, 'password'),
        role: 'client',
      })
      setCurrentUser(user)
      return HttpResponse.json(toUser(user), { status: 201 })
    }),
  ),

  http.post(
    '/api/auth/login',
    handle(async ({ request }) => {
      const body = v.asObject(await readJson(request))
      const user = checkCredentials(
        v.text(body, 'email', 'Email'),
        v.text(body, 'password', 'Пароль'),
      )
      setCurrentUser(user)
      return HttpResponse.json(toUser(user))
    }),
  ),

  http.post(
    '/api/auth/logout',
    handle(() => {
      requireUser()
      setCurrentUser(null)
      return noContent()
    }),
  ),

  // 200 User или 401 — так фронт узнаёт, вошёл ли пользователь
  http.get(
    '/api/auth/me',
    handle(() => HttpResponse.json(toUser(requireUser()))),
  ),
]
