import { NextRequest, NextResponse } from 'next/server'
import { currentShop } from '@/lib/yaan/auth'
import { cancelVisit, lookUp, recordVisit, Refused, route, shopView } from '@/lib/yaan/service'

export const dynamic = 'force-dynamic'

async function shop(req: NextRequest) {
  const id = await currentShop(req)
  if (!id) throw new Refused('ร้านยังไม่ได้เข้าสู่ระบบ', 401)
  return id
}

// GET → today at this shop.   GET ?code=123456 → one customer, as the till shows them
export const GET = route(async (req) => {
  const id = await shop(req)
  const code = req.nextUrl.searchParams.get('code')
  return NextResponse.json(code ? await lookUp(id, code) : await shopView(id))
})

// POST { action: 'visit', code, bill, right, isNew? } | { action: 'void', code, visit }
export const POST = route(async (req, b) => {
  const id = await shop(req)
  if (b.action === 'visit') return NextResponse.json(await recordVisit(id, b))
  if (b.action !== 'void') throw new Refused('unknown action')
  await cancelVisit(id, b)
  return NextResponse.json({ ok: true })
})
