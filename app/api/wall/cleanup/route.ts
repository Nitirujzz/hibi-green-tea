import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { deleteExpiredPhotos, moderation } from '@/lib/wall/store'
import { isStaff } from '@/lib/wall/staff-auth'

export const dynamic = 'force-dynamic'

// Vercel Cron calls this with "Authorization: Bearer <CRON_SECRET>" (see vercel.json).
function isCron(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const got = Buffer.from(req.headers.get('authorization') || '')
  const want = Buffer.from(`Bearer ${secret}`)
  return got.length === want.length && timingSafeEqual(got, want)
}

// GET /api/wall/cleanup → deletes selfies older than WALL_PHOTO_RETENTION_DAYS (PDPA retention)
export async function GET(req: NextRequest) {
  if (!isCron(req) && !isStaff(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  try {
    const deleted = await deleteExpiredPhotos()
    return NextResponse.json({ deleted, retentionDays: moderation.photoRetentionDays })
  } catch (err) {
    console.error('[wall] cleanup failed', err)
    return NextResponse.json({ error: 'cleanup failed' }, { status: 503 })
  }
}
