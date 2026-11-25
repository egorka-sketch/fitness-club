import { http, HttpResponse } from 'msw/http'
import { db } from '../db'
import { handle } from '../http'

// api.md, раздел 5
export const classTypeHandlers = [
  http.get(
    '/api/class-types',
    handle(() => HttpResponse.json({ items: db.class_types, total: db.class_types.length })),
  ),
]
