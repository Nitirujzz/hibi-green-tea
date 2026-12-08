import { NextRequest, NextResponse } from 'next/server'
import { listForStaff, maybeDeleteExpiredPhotos, moderation, usingSupabase } from '@/lib/wall/store'
import { isStaff } from '@/lib/wall/staff-auth'

export const dynamic = 'force-dynamic'

// GET /api/wall/staff  (header x-wall-key) → latest drawings with their status
export async function GET(req: NextRequest) {
  if (!isStaff(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  maybeDeleteExpiredPhotos() // the staff page polls, so expired selfies go even without the daily cron
  const drawings = await listForStaff(80)
  return NextResponse.json({
    now: new Date().toISOString(),
    mode: moderation.mode,
    holdSeconds: moderation.holdSeconds,
    photoMode: moderation.photoMode,
    photoRetentionDays: moderation.photoRetentionDays,
    storage: usingSupabase ? 'supabase' : 'memory',
    drawings,
  })
}
