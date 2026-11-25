import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import type { ErrorCode } from '@/api/types'

/*
 * Одна таблица «код ошибки → что показать» (docs/frontend-plan.md, раздел 6.1).
 * Record<ErrorCode, …> заставляет TypeScript проверить, что описан каждый код из api.md:
 * если в types.ts появится новый код, а здесь его забудут, сборка упадёт.
 */

/** Как интерфейс реагирует на ошибку */
export type ErrorReaction =
  /** всплывающее уведомление; refetch — заодно обновить данные на экране */
  | { kind: 'toast'; refetch?: boolean }
  /** подсветить поле формы с этим именем и показать текст под ним */
  | { kind: 'field'; field: string }
  /** сообщение в самой форме (когда неизвестно, какое поле виновато) */
  | { kind: 'form' }
  /** модальное окно с действием, например «Выбрать тариф» */
  | { kind: 'modal'; modal: 'need_membership' }

interface ErrorRule {
  /** текст для пользователя */
  text: string
  reaction: ErrorReaction
  /** true — показывать сообщение сервера (оно точнее), а text оставить запасным */
  preferServerText?: boolean
}

export const ERROR_RULES: Record<ErrorCode, ErrorRule> = {
  validation_error: {
    text: 'Проверьте введённые данные',
    reaction: { kind: 'form' },
    preferServerText: true,
  },
  unauthorized: { text: 'Войдите, чтобы продолжить', reaction: { kind: 'toast' } },
  invalid_credentials: {
    text: 'Неверный email или пароль',
    reaction: { kind: 'field', field: 'password' },
    preferServerText: true, // при смене пароля сервер ответит «Неверный старый пароль»
  },
  forbidden: { text: 'Недостаточно прав для этого действия', reaction: { kind: 'toast' } },
  not_found: { text: 'Не найдено', reaction: { kind: 'toast' }, preferServerText: true },
  email_taken: {
    text: 'Этот email уже зарегистрирован',
    reaction: { kind: 'field', field: 'email' },
  },
  no_active_membership: {
    text: 'На дату занятия нет действующего абонемента',
    reaction: { kind: 'modal', modal: 'need_membership' },
  },
  no_visits_left: {
    text: 'В абонементе закончились посещения',
    reaction: { kind: 'modal', modal: 'need_membership' },
  },
  no_seats: { text: 'Места только что закончились', reaction: { kind: 'toast', refetch: true } },
  already_booked: {
    text: 'Вы уже записаны на это занятие',
    reaction: { kind: 'toast', refetch: true },
  },
  session_unavailable: {
    text: 'Занятие отменено или уже началось',
    reaction: { kind: 'toast', refetch: true },
  },
  cancel_too_late: {
    text: 'Отменить запись можно не позже чем за 2 часа до начала',
    reaction: { kind: 'toast' },
  },
  has_active_membership: {
    text: 'Уже есть действующий или будущий абонемент',
    reaction: { kind: 'toast', refetch: true },
  },
  trainer_busy: {
    text: 'У тренера в это время уже есть занятие',
    reaction: { kind: 'field', field: 'trainer_id' },
  },
  room_busy: { text: 'Зал в это время занят', reaction: { kind: 'field', field: 'room' } },
  internal: { text: 'Ошибка сервера. Попробуйте ещё раз', reaction: { kind: 'toast' } },
  network: { text: 'Нет связи с сервером. Проверьте интернет', reaction: { kind: 'toast' } },
}

export interface ErrorInfo {
  code: ErrorCode
  text: string
  reaction: ErrorReaction
}

/** Превращает любую пойманную ошибку в «что показать пользователю» */
export function describeError(error: unknown): ErrorInfo {
  if (error instanceof ApiError) {
    // На случай кода, которого нет в таблице (сервер новее фронта), берём правило internal
    const rule = ERROR_RULES[error.code] ?? ERROR_RULES.internal
    const text = rule.preferServerText && error.message ? error.message : rule.text
    return { code: error.code, text, reaction: rule.reaction }
  }
  // Не ошибка API, а сбой в самом коде фронта
  console.error(error)
  return { code: 'internal', text: ERROR_RULES.internal.text, reaction: { kind: 'toast' } }
}

/** Самый частый случай: просто показать ошибку тостом */
export function toastError(error: unknown): void {
  toast.error(describeError(error).text)
}

/**
 * Для форм: если ошибка относится к полю — вернёт { имя_поля: текст },
 * чтобы форма подсветила поле. Иначе вернёт null (тогда ошибку показывают тостом или в форме).
 */
export function fieldErrorOf(error: unknown): Record<string, string> | null {
  const info = describeError(error)
  if (info.reaction.kind !== 'field') return null
  return { [info.reaction.field]: info.text }
}
