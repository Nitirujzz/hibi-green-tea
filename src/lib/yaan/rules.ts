// YaanPass rules. Pure functions only: no storage, no network, so they can be tested alone.
//
// A customer's card is rebuilt from their event list (visit, pick, skip, prize, void).
// `seq` numbers a customer's events 1, 2, 3 …; an offer and the right picked from it both
// carry the seq of the visit that created them.

export const DAY = 86_400_000
export const RIGHT_DAYS = 7
export const MAX_HELD = 2
export const TIERS = [4, 6, 10] as const
export const TOP_TIER_LIMIT = 50

export const TYPES = { cafe: 'คาเฟ่', food: 'ร้านอาหาร', sweet: 'ของหวาน', ice: 'ไอศกรีม', snack: 'ขนมและเบเกอรี่' } as const
export type ShopType = keyof typeof TYPES

export type Shop = {
  id: string
  zone: number
  type: ShopType
  name: string
  menu: string
  right: string
  min: number
  /** Most rights to this shop that customers may pick in 7 days. */
  cap: number
  open: boolean
}

export type Config = { wave: number; p4: string; p6: string; p10: string; since: number; prevSince: number }
export const DEFAULT_CONFIG: Config = { wave: 1, p4: '', p6: '', p10: '', since: 0, prevSince: 0 }

export type EventBody =
  | { t: 'visit'; shop: string; bill: number; offer: string[]; use?: number; usedFrom?: string; isNew?: boolean }
  | { t: 'pick'; shop: string; offer: number; swap?: number }
  | { t: 'skip'; offer: number }
  | { t: 'prize'; tier: number }
  | { t: 'void'; shop: string; target: number; usedFrom?: string }
export type YaanEvent = EventBody & { m: string; seq: number; at: number }

export type Right = {
  id: number
  from: string
  to: string
  at: number
  exp: number
  st: 'held' | 'used' | 'swapped'
  usedAt?: number
  isNew?: boolean
}
export type Offer = { id: number; from: string; shops: string[]; exp: number; done?: boolean }
export type Visit = { id: number; shop: string; bill: number; at: number; right: Right | null }
export type Card = {
  stamps: Record<string, number>
  visits: Visit[]
  rights: Right[]
  offers: Offer[]
  prizes: Record<number, number>
}

const STARTER_RIGHT: Record<ShopType, string> = {
  cafe: 'ลด 20 บาท',
  food: 'ของทานเล่นฟรี 1 จาน',
  sweet: 'ท็อปปิ้ง 1 อย่างฟรี',
  ice: 'เพิ่ม 1 สกู๊ปฟรี',
  snack: 'ขนม 1 ชิ้นฟรี',
}

/** The 20 places of season 1: 10 in each zone. Names and rights are placeholders until the team edits them. */
export const PLAN: Shop[] = [1, 2].flatMap((zone) =>
  (
    [
      ['cafe', 2],
      ['food', 4],
      ['sweet', 2],
      ['ice', 1],
      ['snack', 1],
    ] as [ShopType, number][]
  ).flatMap(([type, n]) =>
    Array.from({ length: n }, (_, i) => {
      const hibi = zone === 1 && type === 'cafe' && i === 0
      return {
        id: `z${zone}-${type}-${i + 1}`,
        zone,
        type,
        name: hibi ? 'Hibi Matcha' : `${type === 'snack' ? 'ร้านขนม' : TYPES[type]} ${(zone - 1) * n + i + 1}`,
        menu: hibi ? 'มัทฉะ' : '',
        right: hibi ? 'มัทฉะแก้วเล็กฟรี' : STARTER_RIGHT[type],
        min: type === 'ice' || type === 'snack' ? 60 : 100,
        cap: 40,
        open: true,
      }
    }),
  ),
)

/** Calendar day in Bangkok (UTC+7, no daylight saving), whatever time zone the server runs in. */
export const bkkDay = (t: number) => new Date(t + 7 * 3_600_000).toISOString().slice(0, 10)
export const bkkDayStart = (t: number) => Date.parse(`${bkkDay(t)}T00:00:00+07:00`)

export const isLive = (s: Shop, wave: number) => s.open && s.zone <= wave

/** Rebuilds one customer's card. Events before `since` (a reset) do not count. */
export function fold(events: YaanEvent[], since = 0): Card {
  const list = events.filter((e) => e.at > since).sort((a, b) => a.seq - b.seq)
  const voided = new Set(list.flatMap((e) => (e.t === 'void' ? [e.target] : [])))
  const card: Card = { stamps: {}, visits: [], rights: [], offers: [], prizes: {} }
  for (const e of list) {
    if (e.t === 'visit') {
      if (voided.has(e.seq)) continue
      card.stamps[e.shop] ??= e.at
      const right = card.rights.find((r) => r.id === e.use && r.to === e.shop && r.st === 'held' && e.at <= r.exp) ?? null
      if (right) {
        right.st = 'used'
        right.usedAt = e.at
        right.isNew = Boolean(e.isNew)
      }
      card.visits.push({ id: e.seq, shop: e.shop, bill: e.bill, at: e.at, right })
      if (e.offer.length) card.offers.push({ id: e.seq, from: e.shop, shops: e.offer, exp: e.at + RIGHT_DAYS * DAY })
    } else if (e.t === 'pick') {
      if (pickProblem(card, e.offer, e.shop, e.swap, e.at)) continue
      const offer = card.offers.find((o) => o.id === e.offer)!
      const old = card.rights.find((r) => r.id === e.swap)
      if (old) old.st = 'swapped'
      offer.done = true
      card.rights.push({ id: offer.id, from: offer.from, to: e.shop, at: e.at, exp: offer.exp, st: 'held' })
    } else if (e.t === 'skip') {
      const offer = card.offers.find((o) => o.id === e.offer)
      if (offer) offer.done = true
    } else if (e.t === 'prize') {
      card.prizes[e.tier] = e.at
    }
  }
  return card
}

export const heldRights = (c: Card, now: number) => c.rights.filter((r) => r.st === 'held' && r.exp >= now)
export const openOffers = (c: Card, now: number) => c.offers.filter((o) => !o.done && o.exp >= now)
export const visitedToday = (c: Card, shop: string, now: number) =>
  c.visits.some((v) => v.shop === shop && bkkDay(v.at) === bkkDay(now))
export const duePrizes = (c: Card) => TIERS.filter((t) => Object.keys(c.stamps).length >= t && !c.prizes[t])

/** Why this pick is not allowed, or null when it is. */
export function pickProblem(c: Card, offerId: number, to: string, swap: number | undefined, now: number) {
  const offer = openOffers(c, now).find((o) => o.id === offerId)
  if (!offer) return 'สิทธิ์นี้เลือกไปแล้วหรือหมดอายุแล้ว'
  if (!offer.shops.includes(to)) return 'เลือกได้เฉพาะร้านที่ระบบเสนอ'
  const held = heldRights(c, now)
  if (swap !== undefined && !held.some((r) => r.id === swap)) return 'สิทธิ์ใบที่จะเปลี่ยนใช้ไปแล้วหรือหมดอายุแล้ว'
  const keep = held.filter((r) => r.id !== swap)
  if (keep.some((r) => r.to === to)) return 'มีสิทธิ์ของร้านนี้อยู่แล้ว'
  if (keep.length >= MAX_HELD) return `ถือได้ไม่เกิน ${MAX_HELD} สิทธิ์ ต้องเลือกใบเก่าที่จะเปลี่ยน`
  return null
}

/**
 * Why a shop cannot cancel this visit, or null when it can. Only the customer's latest visit:
 * later events build on earlier ones, so cancelling further back would rewrite them.
 */
export function voidProblem(c: Card, visitId: number, shop: string, now: number) {
  const visit = c.visits.find((v) => v.id === visitId)
  if (!visit || visit.shop !== shop) return 'ไม่พบรายการนี้ หรือยกเลิกไปแล้ว'
  if (bkkDay(visit.at) !== bkkDay(now)) return 'ยกเลิกได้เฉพาะรายการของวันนี้'
  if (c.visits[c.visits.length - 1].id !== visitId) return 'ลูกค้าไปซื้อที่ร้านอื่นต่อแล้ว จึงยกเลิกรายการนี้ไม่ได้'
  return null
}

// What to offer after each type of shop: one shop from the first list, one from the second.
const NEXT: Record<ShopType, [ShopType[], ShopType[]]> = {
  food: [['cafe', 'sweet'], ['ice', 'snack', 'sweet', 'cafe']],
  cafe: [['food'], ['snack', 'sweet', 'ice']],
  sweet: [['food'], ['cafe']],
  ice: [['food'], ['cafe']],
  snack: [['food'], ['cafe']],
}

/** In the last 7 days: rights picked for each shop, and customers each shop received. */
export type Load = { given: Record<string, number>; received: Record<string, number> }

/** Two shops to offer: same zone first, then the shop that received the fewest customers this week. */
export function suggest(c: Card, at: Shop, shops: Shop[], wave: number, load: Load, now: number, random = Math.random): string[] {
  const skip = new Set([
    at.id,
    ...Object.keys(c.stamps),
    ...heldRights(c, now).map((r) => r.to),
    ...openOffers(c, now).flatMap((o) => o.shops),
  ])
  const given = (id: string) => load.given[id] ?? 0
  const pool = shops
    .filter((s) => isLive(s, wave) && !skip.has(s.id) && given(s.id) < s.cap)
    .map((s) => ({ s, rank: (s.zone === at.zone ? 0 : 1e6) + (load.received[s.id] ?? 0) * 1e3 + given(s.id) + random() * 0.9 }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.s)
  const out: Shop[] = []
  const first = (ok: (s: Shop) => boolean) => pool.find((s) => !out.includes(s) && ok(s))
  const newType = (s: Shop) => !out.some((o) => o.type === s.type)
  for (const wanted of NEXT[at.type]) {
    const s = first((x) => wanted.includes(x.type) && newType(x)) ?? first((x) => x.type !== at.type && newType(x)) ?? first(() => true)
    if (s) out.push(s)
  }
  return out.map((s) => s.id)
}
