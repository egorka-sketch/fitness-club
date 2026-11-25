import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useRegister } from '@/api/queries'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dates'
import { describeError, fieldErrorOf } from '@/lib/errors'
import { maskPhone, phoneDigits, toApiPhone } from '@/lib/phone'

/** Минимальная длина пароля — правило 7 из api.md */
const PASSWORD_MIN = 8

/*
 * Регистрация (раздел 5.1): POST /api/auth/register. Сервер создаёт клиента и сразу
 * «входит» им; дальше, как и при входе, со страницы уводит охранник GuestOnly.
 */
export function Register() {
  const register = useRegister()
  const [searchParams] = useSearchParams()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('') // только 10 цифр, без «+7» — см. lib/phone.ts
  const [birthDay, setBirthDay] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')

  /** Проверка полей до запроса. Сервер проверит всё ещё раз — это лишь быстрая подсказка */
  const validate = (): Record<string, string> => {
    const found: Record<string, string> = {}
    if (!name.trim()) found.name = 'Укажите ФИО'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      found.email = 'Проверьте email: нужен вид name@site.ru'
    // телефон необязателен, но если начали вводить — нужен целиком
    if (phone.length > 0 && phone.length < 10)
      found.phone = 'Введите номер полностью или оставьте поле пустым'
    if (!birthDay) found.birth_day = 'Укажите дату рождения'
    // даты в формате ГГГГ-ММ-ДД можно сравнивать как строки
    else if (birthDay > todayKey()) found.birth_day = 'Дата рождения не может быть в будущем'
    if (password.length < PASSWORD_MIN) found.password = `Пароль не короче ${PASSWORD_MIN} символов`
    return found
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    register.mutate(
      {
        name: name.trim(),
        email: email.trim(),
        // пустой телефон в запрос не кладём совсем: поле необязательное
        ...(phone ? { phone: toApiPhone(phone) } : {}),
        birth_day: birthDay,
        password,
      },
      {
        onError: (error) => {
          const fieldError = fieldErrorOf(error) // например, email_taken → под поле email
          if (fieldError) setErrors(fieldError)
          else setFormError(describeError(error).text)
        },
      },
    )
  }

  const next = searchParams.get('next')
  const loginLink = next ? `/login?next=${encodeURIComponent(next)}` : '/login'

  return (
    <>
      <h1 className="heading-2">Регистрация</h1>
      <p className="mt-3 text-text-muted">
        Уже есть аккаунт?{' '}
        <Link
          to={loginLink}
          className="rounded-sm font-semibold text-accent hover:text-accent-hover"
        >
          Войти
        </Link>
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-5">
        <Field label="ФИО" htmlFor="name" error={errors.name}>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Иванов Иван Иванович"
            value={name}
            onChange={(e) => setName(e.target.value)}
            invalid={Boolean(errors.name)}
          />
        </Field>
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

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Телефон" htmlFor="phone" error={errors.phone} hint="Необязательно">
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+7 (___) ___-__-__"
              // В поле показываем номер с маской, а в состоянии держим только цифры
              value={maskPhone(phone)}
              onChange={(e) => setPhone(phoneDigits(e.target.value))}
              invalid={Boolean(errors.phone)}
            />
          </Field>
          <Field label="Дата рождения" htmlFor="birth_day" error={errors.birth_day}>
            <Input
              id="birth_day"
              type="date"
              autoComplete="bday"
              max={todayKey()}
              value={birthDay}
              onChange={(e) => setBirthDay(e.target.value)}
              invalid={Boolean(errors.birth_day)}
            />
          </Field>
        </div>

        <Field label="Пароль" htmlFor="password" error={errors.password}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={Boolean(errors.password)}
          />
          <PasswordLength length={password.length} />
        </Field>

        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" size="lg" loading={register.isPending}>
          Зарегистрироваться
        </Button>
      </form>
    </>
  )
}

/** Индикатор длины пароля: 8 делений заполняются по мере ввода */
function PasswordLength({ length }: { length: number }) {
  const isEnough = length >= PASSWORD_MIN
  return (
    <div className="flex items-center gap-3">
      <div aria-hidden className="flex flex-1 gap-1">
        {Array.from({ length: PASSWORD_MIN }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors duration-150',
              i >= length ? 'bg-surface-3' : isEnough ? 'bg-accent' : 'bg-warning',
            )}
          />
        ))}
      </div>
      <p className="w-36 text-right numeric text-xs text-text-muted">
        {isEnough ? 'Длины достаточно' : `${length} из ${PASSWORD_MIN} символов`}
      </p>
    </div>
  )
}
