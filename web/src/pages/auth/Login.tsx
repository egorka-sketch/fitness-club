import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useLogin } from '@/api/queries'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { describeError, fieldErrorOf } from '@/lib/errors'
import { DemoLogin } from './DemoLogin'

/*
 * Вход (раздел 5.1): POST /api/auth/login.
 *
 * После успешного входа страница сама никуда не переходит. Хук useLogin кладёт пользователя
 * в кэш, а охранник GuestOnly (app/guards.tsx), в который обёрнута эта страница, замечает
 * вошедшего и уводит его по адресу из ?next= или в кабинет по роли.
 */
export function Login() {
  const login = useLogin()
  const [searchParams] = useSearchParams()

  // Значения полей хранятся в состоянии компонента — это «управляемая форма»
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Ошибки под полями: { имя_поля: текст }. formError — ошибка, не привязанная к полю
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault() // не даём браузеру перезагрузить страницу при отправке формы
    setFormError('')

    // Проверка до запроса: пустые поля нет смысла отправлять
    const found: Record<string, string> = {}
    if (!email.trim()) found.email = 'Укажите email'
    if (!password) found.password = 'Введите пароль'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    login.mutate(
      { email: email.trim(), password },
      {
        onError: (error) => {
          // Таблица lib/errors.ts решает, куда показать ошибку: под поле или над кнопкой
          const fieldError = fieldErrorOf(error)
          if (fieldError) setErrors(fieldError)
          else setFormError(describeError(error).text)
        },
      },
    )
  }

  // ссылка на регистрацию сохраняет ?next=, чтобы новый клиент попал туда же, куда шёл
  const next = searchParams.get('next')
  const registerLink = next ? `/register?next=${encodeURIComponent(next)}` : '/register'

  return (
    <>
      <h1 className="heading-2">Вход</h1>
      <p className="mt-3 text-text-muted">
        Нет аккаунта?{' '}
        <Link
          to={registerLink}
          className="rounded-sm font-semibold text-accent hover:text-accent-hover"
        >
          Зарегистрироваться
        </Link>
      </p>

      {/* noValidate: отключаем всплывающие подсказки браузера, ошибки показываем сами под полями */}
      <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-5">
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="ivan@mail.ru"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={Boolean(errors.email)}
          />
        </Field>
        <Field label="Пароль" htmlFor="password" error={errors.password}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={Boolean(errors.password)}
          />
        </Field>

        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" size="lg" loading={login.isPending}>
          Войти
        </Button>
      </form>

      <div className="mt-8">
        <DemoLogin />
      </div>
    </>
  )
}
