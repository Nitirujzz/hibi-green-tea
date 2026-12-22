import { NextResponse } from 'next/server'
import { signInShop, signOutShop } from '@/lib/yaan/auth'
import { Refused, route } from '@/lib/yaan/service'

// POST { shop, key } → signs this device in as the shop.   POST { out: true } → signs out
export const POST = route(async (_req, b) => {
  if (b.out) return signOutShop(NextResponse.json({ ok: true }))
  const res = await signInShop(NextResponse.json({ ok: true }), String(b.shop), String(b.key))
  if (!res) throw new Refused('รหัสร้านไม่ถูกต้อง ขอรหัสใหม่จากทีมกลางได้', 401)
  return res
})
