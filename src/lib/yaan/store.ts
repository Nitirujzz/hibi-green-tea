// Storage for YaanPass: Supabase over REST, or this process's memory when it is not configured
// (local trials only: on Vercel every instance has its own memory).
// Tables: docs/yaanpass/schema.sql

import { DEFAULT_CONFIG, PLAN, type Config, type EventBody, type Shop, type YaanEvent } from './rules'

export type Member = {
  code: string
  lineId: string | null
  name: string
  consentAt: number
  consentVersion: string
  resetAt: number
  prevResetAt: number
  deletedAt: number
}
export type ShopEdit = Pick<Shop, 'name' | 'menu' | 'right' | 'min' | 'cap' | 'open'>

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/$/, '')
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
export const usingSupabase = Boolean(URL_ && KEY)

/* ---------------------------- memory ---------------------------- */

type Memory = { members: Member[]; events: YaanEvent[]; shops: Record<string, ShopEdit>; keys: Record<string, string>; config: Config }
const g = globalThis as unknown as { __yaan?: Memory }
const mem = (g.__yaan ??= { members: [], events: [], shops: {}, keys: {}, config: { ...DEFAULT_CONFIG } })

/* ----------------------------- REST ----------------------------- */

const PAGE = 1000 // Supabase returns at most 1000 rows per request by default

class Conflict extends Error {}

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) },
    cache: 'no-store',
  })
  if (res.status === 409) throw new Conflict()
  if (!res.ok) throw new Error(`Supabase ${init.method || 'GET'} ${path.split('?')[0]} failed: ${res.status} ${await res.text()}`)
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

async function all<T>(path: string): Promise<T[]> {
  const out: T[] = []
  for (;;) {
    const page = await rest<T[]>(`${path}&limit=${PAGE}&offset=${out.length}`)
    out.push(...page)
    if (page.length < PAGE) return out
  }
}

async function insert(table: string, row: object): Promise<boolean> {
  try {
    await rest(table, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } })
    return true
  } catch (e) {
    if (e instanceof Conflict) return false
    throw e
  }
}
const upsert = (table: string, row: object) =>
  rest(table, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } })

const iso = (t: number) => (t ? new Date(t).toISOString() : null)
const ms = (t: string | null) => (t ? Date.parse(t) : 0)

type MemberRow = {
  code: string; line_id: string | null; name: string; consent_at: string; consent_version: string
  reset_at: string | null; prev_reset_at: string | null; deleted_at: string | null
}
const toMember = (r: MemberRow): Member => ({
  code: r.code, lineId: r.line_id, name: r.name, consentAt: ms(r.consent_at), consentVersion: r.consent_version,
  resetAt: ms(r.reset_at), prevResetAt: ms(r.prev_reset_at), deletedAt: ms(r.deleted_at),
})
const fromMember = (m: Member): MemberRow => ({
  code: m.code, line_id: m.lineId, name: m.name, consent_at: iso(m.consentAt)!, consent_version: m.consentVersion,
  reset_at: iso(m.resetAt), prev_reset_at: iso(m.prevResetAt), deleted_at: iso(m.deletedAt),
})

type EventRow = { member: string; seq: number; type: string; shop: string | null; used_from: string | null; data: Record<string, unknown>; at: string }
const toEvent = (r: EventRow) =>
  ({ ...r.data, t: r.type, m: r.member, seq: r.seq, at: ms(r.at), ...(r.shop ? { shop: r.shop } : {}), ...(r.used_from ? { usedFrom: r.used_from } : {}) }) as YaanEvent
const fromEvent = (e: YaanEvent): EventRow => {
  const { t, m, seq, at, shop, usedFrom, ...data } = e as EventBody & { m: string; seq: number; at: number; shop?: string; usedFrom?: string }
  return { member: m, seq, type: t, shop: shop ?? null, used_from: usedFrom ?? null, data, at: iso(at)! }
}

/* ---------------------------- members --------------------------- */

const q = encodeURIComponent

export async function getMember(code: string): Promise<Member | null> {
  if (!usingSupabase) return mem.members.find((m) => m.code === code) ?? null
  const [row] = await rest<MemberRow[]>(`yaan_members?code=eq.${q(code)}`)
  return row ? toMember(row) : null
}
export async function getMemberByLine(lineId: string): Promise<Member | null> {
  if (!usingSupabase) return mem.members.find((m) => m.lineId === lineId) ?? null
  const [row] = await rest<MemberRow[]>(`yaan_members?line_id=eq.${q(lineId)}`)
  return row ? toMember(row) : null
}
/** False when the code or the LINE account is already taken. */
export async function addMember(m: Member): Promise<boolean> {
  if (usingSupabase) return insert('yaan_members', fromMember(m))
  if (mem.members.some((x) => x.code === m.code || (m.lineId && x.lineId === m.lineId))) return false
  mem.members.push({ ...m })
  return true
}
export async function saveMember(m: Member): Promise<void> {
  if (!usingSupabase) {
    mem.members = mem.members.map((x) => (x.code === m.code ? { ...m } : x))
    return
  }
  await rest(`yaan_members?code=eq.${q(m.code)}`, { method: 'PATCH', body: JSON.stringify(fromMember(m)), headers: { Prefer: 'return=minimal' } })
}
export async function listMembers(codes?: string[]): Promise<Member[]> {
  if (!usingSupabase) return mem.members.filter((m) => !codes || codes.includes(m.code))
  if (codes && !codes.length) return []
  return (await all<MemberRow>(`yaan_members?order=code${codes ? `&code=in.(${codes.map(q).join(',')})` : ''}`)).map(toMember)
}

/* ----------------------------- events --------------------------- */

export async function memberEvents(code: string): Promise<YaanEvent[]> {
  if (!usingSupabase) return mem.events.filter((e) => e.m === code)
  return (await all<EventRow>(`yaan_events?member=eq.${q(code)}&order=seq`)).map(toEvent)
}
/** Events after `since`, for the whole neighbourhood or only those that touch one shop. */
export async function eventsSince(since: number, shop?: string): Promise<YaanEvent[]> {
  if (!usingSupabase)
    return mem.events.filter((e) => e.at > since && (!shop || ('shop' in e && e.shop === shop) || ('usedFrom' in e && e.usedFrom === shop)))
  const only = shop ? `&or=(shop.eq.${q(shop)},used_from.eq.${q(shop)})` : ''
  return (await all<EventRow>(`yaan_events?at=gt.${q(iso(since || 1)!)}${only}&order=member,seq`)).map(toEvent)
}
/** False when another request already wrote this customer's event number. */
export async function addEvent(e: YaanEvent): Promise<boolean> {
  if (usingSupabase) return insert('yaan_events', fromEvent(e))
  if (mem.events.some((x) => x.m === e.m && x.seq === e.seq)) return false
  mem.events.push(e)
  return true
}

/* ------------------------ shops and season ---------------------- */

type ShopRow = { id: string; name: string; menu: string; right_text: string; min_bill: number; weekly_cap: number; is_open: boolean }

export async function getShops(): Promise<Shop[]> {
  let edits = mem.shops
  if (usingSupabase) {
    const rows = await rest<ShopRow[]>('yaan_shops?select=*')
    edits = Object.fromEntries(
      rows.map((r) => [r.id, { name: r.name, menu: r.menu, right: r.right_text, min: r.min_bill, cap: r.weekly_cap, open: r.is_open }]),
    )
  }
  return PLAN.map((s) => ({ ...s, ...edits[s.id] }))
}
export async function saveShop(id: string, e: ShopEdit): Promise<void> {
  if (!usingSupabase) {
    mem.shops[id] = e
    return
  }
  await upsert('yaan_shops', { id, name: e.name, menu: e.menu, right_text: e.right, min_bill: e.min, weekly_cap: e.cap, is_open: e.open })
}

export async function getShopKeyHashes(): Promise<Record<string, string>> {
  if (!usingSupabase) return { ...mem.keys }
  const rows = await rest<{ shop: string; key_hash: string }[]>('yaan_shop_keys?select=*')
  return Object.fromEntries(rows.map((r) => [r.shop, r.key_hash]))
}
export async function saveShopKeyHash(shop: string, hash: string): Promise<void> {
  if (!usingSupabase) {
    mem.keys[shop] = hash
    return
  }
  await upsert('yaan_shop_keys', { shop, key_hash: hash })
}

type ConfigRow = { wave: number; p4: string; p6: string; p10: string; since: string | null; prev_since: string | null }

export async function getConfig(): Promise<Config> {
  if (!usingSupabase) return { ...mem.config }
  const [r] = await rest<ConfigRow[]>('yaan_config?id=eq.1')
  return r ? { wave: r.wave, p4: r.p4, p6: r.p6, p10: r.p10, since: ms(r.since), prevSince: ms(r.prev_since) } : { ...DEFAULT_CONFIG }
}
export async function saveConfig(c: Config): Promise<void> {
  if (!usingSupabase) {
    mem.config = { ...c }
    return
  }
  await upsert('yaan_config', { id: 1, wave: c.wave, p4: c.p4, p6: c.p6, p10: c.p10, since: iso(c.since), prev_since: iso(c.prevSince) })
}
