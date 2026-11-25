import { http, HttpResponse } from 'msw/http'
import { listTrainerUsers, toTrainer } from '../db'
import { handle } from '../http'

// api.md, раздел 5
export const trainerHandlers = [
  http.get(
    '/api/trainers',
    handle(() => {
      const items = listTrainerUsers().map(toTrainer)
      return HttpResponse.json({ items, total: items.length })
    }),
  ),
]
