import { api } from './client'
import type { ClassType, Page } from './types'

// api.md, раздел 5

export const listClassTypes = () => api.get<Page<ClassType>>('/class-types')
