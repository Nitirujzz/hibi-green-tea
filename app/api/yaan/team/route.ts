import { NextRequest, NextResponse } from 'next/server'
import { isTeam } from '@/lib/yaan/auth'
import { Refused, route, teamAction, teamView } from '@/lib/yaan/service'

export const dynamic = 'force-dynamic'

function guard(req: NextRequest) {
  if (!isTeam(req)) throw new Refused('รหัสทีมกลางไม่ถูกต้อง', 401)
}

// Header x-yaan-key: YAAN_ADMIN_KEY.   GET → the whole season.   POST { action, … } → see teamAction
export const GET = route(async (req) => {
  guard(req)
  return NextResponse.json(await teamView())
})
export const POST = route(async (req, b) => {
  guard(req)
  const done = await teamAction(b)
  return NextResponse.json({ ...done, view: await teamView() })
})
