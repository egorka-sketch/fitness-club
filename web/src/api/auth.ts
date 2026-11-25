import { api } from './client'
import type { LoginBody, RegisterBody, User } from './types'

// api.md, раздел 5. После register и login сервер ставит httpOnly-cookie с JWT.

export const register = (body: RegisterBody) => api.post<User>('/auth/register', body)

export const login = (body: LoginBody) => api.post<User>('/auth/login', body)

export const logout = () => api.post<void>('/auth/logout')

/** Текущий пользователь. 401 значит «гость» */
export const getMe = () => api.get<User>('/auth/me')
