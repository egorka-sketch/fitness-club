import { api } from './client'
import type { Page, Trainer } from './types'

// api.md, раздел 5

export const listTrainers = () => api.get<Page<Trainer>>('/trainers')
