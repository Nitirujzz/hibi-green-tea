import { NextResponse } from 'next/server'
import { demoMode, signInMember, verifyLine } from '@/lib/yaan/auth'
import { openCard, Refused, route } from '@/lib/yaan/service'
import { getMemberByLine } from '@/lib/yaan/store'

// POST { idToken }                       → signs in, or { needConsent, name } for a first visit
// POST { idToken, consent: true, name }  → opens a card and signs in
// POST { demo: <random id>, … }          → the same without LINE, in demo mode only
export const POST = route(async (_req, b) => {
  const who =
    demoMode && typeof b.demo === 'string' && /^[\w-]{8,64}$/.test(b.demo)
      ? { lineId: `demo:${b.demo}`, name: '' }
      : typeof b.idToken === 'string'
        ? await verifyLine(b.idToken)
        : null
  if (!who) throw new Refused('เข้าสู่ระบบ LINE ไม่สำเร็จ ปิดหน้านี้แล้วเปิดจาก LINE อีกครั้ง', 401)
  let member = await getMemberByLine(who.lineId)
  if (!member) {
    if (b.consent !== true) return NextResponse.json({ needConsent: true, name: who.name.slice(0, 30) })
    member = await openCard(who.lineId, b.name)
  }
  return signInMember(NextResponse.json({ ok: true }), member.code)
})
