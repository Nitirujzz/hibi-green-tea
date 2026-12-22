import { NextRequest, NextResponse } from 'next/server'
import { currentMember, signOutMember } from '@/lib/yaan/auth'
import { cardView, closeCard, pick, Refused, route } from '@/lib/yaan/service'

export const dynamic = 'force-dynamic'

async function me(req: NextRequest) {
  const m = await currentMember(req)
  if (!m) throw new Refused('ยังไม่ได้เข้าสู่ระบบ', 401)
  return m
}

// GET → the customer's own card
export const GET = route(async (req) => NextResponse.json(await cardView(await me(req))))

// POST { action: 'pick', offer, shop, swap? } | { action: 'skip', offer } | { action: 'delete' }
export const POST = route(async (req, b) => {
  const m = await me(req)
  if (b.action === 'delete') {
    await closeCard(m)
    return signOutMember(NextResponse.json({ ok: true }))
  }
  if (b.action !== 'pick' && b.action !== 'skip') throw new Refused('unknown action')
  await pick(m, b)
  return NextResponse.json(await cardView(m))
})
