import { timingSafeEqual } from 'node:crypto'
import type { NextRequest } from 'next/server'

/** True when the request carries the staff key (header x-wall-key = WALL_ADMIN_KEY). */
export function isStaff(req: NextRequest) {
  const key = process.env.WALL_ADMIN_KEY
  const given = req.headers.get('x-wall-key')
  if (!key || !given) return false
  const a = Buffer.from(key)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}
