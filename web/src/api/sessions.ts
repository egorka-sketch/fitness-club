import { api } from './client'
import type { Page, Session, SessionBody, SessionsParams } from './types'

// api.md, раздел 5

/** Расписание за период. from и to обязательны, диапазон не больше 31 дня */
export const listSessions = (params: SessionsParams) => api.get<Page<Session>>('/sessions', params)

/** Ошибки: trainer_busy, room_busy, validation_error */
export const createSession = (body: SessionBody) => api.post<Session>('/sessions', body)

/** Отмена занятия: записи клиентов отменяются, посещения возвращаются в абонементы */
export const cancelSession = (id: number) => api.post<Session>(`/sessions/${id}/cancel`)
