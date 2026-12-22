// Who is calling: a customer (LINE ID token, then our own cookie), a shop (key, then cookie),
// or the team (YAAN_ADMIN_KEY header). Cookies are signed with YAAN_SESSION_SECRET.

import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { NextRequest, NextResponse } from 'next/server'
import { getMember, getShopKeyHashes, type Member } from './store'

const CHANNEL = process.env.YAAN_LINE_CHANNEL_ID || ''
/** Trial without LINE: anyone can open a card. Never on the production site. */
export const demoMode = process.env.YAAN_DEMO === '1' && !CHANNEL && process.env.VERCEL_ENV !== 'production'

const g = globalThis as unknown as { __yaanSecret?: string }
const SECRET = process.env.YAAN_SESSION_SECRET || (demoMode ? (g.__yaanSecret ??= randomBytes(32).toString('hex')) : '')
export const configured = Boolean(SECRET && (CHANNEL || demoMode))

const mac = (text: string) => createHmac('sha256', SECRET).update(text).digest('base64url')
function same(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

const MEMBER_COOKIE = 'yaan_member'
const SHOP_COOKIE = 'yaan_shop'
const SESSION_DAYS = 60

type Session = { k: 'member' | 'shop'; id: string; v?: string; exp: number }
const sign = (s: Session) => {
  const body = Buffer.from(JSON.stringify(s)).toString('base64url')
  return `${body}.${mac(`session:${body}`)}`
}
function read(token: string | undefined, kind: Session['k']): Session | null {
  const [body, sig] = (token || '').split('.')
  if (!SECRET || !body || !sig || !same(sig, mac(`session:${body}`))) return null
  const s = JSON.parse(Buffer.from(body, 'base64url').toString()) as Session
  return s.k === kind && s.exp > Date.now() ? s : null
}
function setCookie(res: NextResponse, name: string, value: string) {
  res.cookies.set(name, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && !demoMode,
    path: '/',
    maxAge: value ? SESSION_DAYS * 86_400 : 0,
  })
  return res
}

export const signInMember = (res: NextResponse, code: string) =>
  setCookie(res, MEMBER_COOKIE, sign({ k: 'member', id: code, exp: Date.now() + SESSION_DAYS * 86_400_000 }))
export const signOutMember = (res: NextResponse) => setCookie(res, MEMBER_COOKIE, '')

export async function currentMember(req: NextRequest): Promise<Member | null> {
  const s = read(req.cookies.get(MEMBER_COOKIE)?.value, 'member')
  const m = s && (await getMember(s.id))
  return m && !m.deletedAt ? m : null
}

/* ----------------------------- shops ----------------------------- */

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no I, L, O, 0, 1: people type it
export const newShopKey = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
export const hashShopKey = (shop: string, key: string) => mac(`shop:${shop}:${key.trim().toUpperCase()}`)

/** Signs the shop in when the key is right. The cookie dies when the team makes a new key. */
export async function signInShop(res: NextResponse, shop: string, key: string) {
  const hashes = await getShopKeyHashes()
  const saved = Object.hasOwn(hashes, shop) ? hashes[shop] : ''
  if (!saved || !same(saved, hashShopKey(shop, key))) return null
  return setCookie(res, SHOP_COOKIE, sign({ k: 'shop', id: shop, v: saved.slice(0, 12), exp: Date.now() + SESSION_DAYS * 86_400_000 }))
}
export const signOutShop = (res: NextResponse) => setCookie(res, SHOP_COOKIE, '')

export async function currentShop(req: NextRequest): Promise<string | null> {
  const s = read(req.cookies.get(SHOP_COOKIE)?.value, 'shop')
  if (!s) return null
  return (await getShopKeyHashes())[s.id]?.slice(0, 12) === s.v ? s.id : null
}

/* ------------------------------ team ----------------------------- */

export function isTeam(req: NextRequest) {
  const key = process.env.YAAN_ADMIN_KEY || ''
  return Boolean(key) && same(req.headers.get('x-yaan-key') || '', key)
}

/* ------------------------------ LINE ----------------------------- */

/** Asks LINE whether the ID token is genuine and meant for our channel. Null when it is not. */
export async function verifyLine(idToken: string): Promise<{ lineId: string; name: string } | null> {
  if (!CHANNEL) return null
  const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ id_token: idToken, client_id: CHANNEL }),
    cache: 'no-store',
  })
  if (res.status >= 500) throw new Error(`LINE verify failed: ${res.status}`)
  if (!res.ok) return null
  const p = (await res.json()) as { sub?: string; name?: string }
  return p.sub ? { lineId: p.sub, name: p.name || '' } : null
}
