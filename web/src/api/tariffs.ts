import { api } from './client'
import type { Page, Tariff } from './types'

/** Тарифы по возрастанию цены */
export const listTariffs = () => api.get<Page<Tariff>>('/tariffs')
