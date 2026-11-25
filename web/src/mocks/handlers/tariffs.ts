import { http, HttpResponse } from 'msw/http'
import { listTariffs } from '../db'
import { handle } from '../http'

// api.md, раздел 5
export const tariffHandlers = [
  http.get(
    '/api/tariffs',
    handle(() => {
      const items = listTariffs(false)
      return HttpResponse.json({ items, total: items.length })
    }),
  ),
]
