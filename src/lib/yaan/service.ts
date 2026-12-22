// What customers, shops and the team can do. Every rule is checked here, on the server.

import { randomInt } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { configured, hashShopKey, newShopKey } from './auth'
import {
  bkkDay, bkkDayStart, DAY, duePrizes, fold, heldRights, isLive, openOffers, pickProblem, PLAN, suggest, TIERS, TOP_TIER_LIMIT,
  visitedToday, voidProblem, type Card, type Config, type EventBody, type Load, type Shop, type YaanEvent,
} from './rules'
import * as db from './store'
import type { Member } from './store'

export const CONSENT_VERSION = '2027-01'

/** An answer meant for the person on the page (shown in Thai as is). */
export class Refused extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

/** Wraps a route: setup check, JSON body, and errors as { error }. */
export function route(run: (req: NextRequest, body: Record<string, unknown>) => Promise<NextResponse>) {
  return async (req: NextRequest) => {
    if (!configured) return NextResponse.json({ error: 'ระบบ YaanPass ยังไม่ได้ตั้งค่า' }, { status: 503 })
    let body: Record<string, unknown> = {}
    if (req.method !== 'GET') {
      // A form on another site cannot send JSON without the browser asking us first.
      if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'JSON only' }, { status: 415 })
      const parsed: unknown = await req.json().catch(() => null)
      if (!parsed || typeof parsed !== 'object') return NextResponse.json({ error: 'bad JSON' }, { status: 400 })
      body = parsed as Record<string, unknown>
    }
    try {
      return await run(req, body)
    } catch (e) {
      if (e instanceof Refused) return NextResponse.json({ error: e.message }, { status: e.status })
      console.error('[yaan]', e)
      return NextResponse.json({ error: 'ระบบขัดข้อง ลองอีกครั้ง' }, { status: 503 })
    }
  }
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const whole = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null

const sinceOf = (m: Member, c: Config) => Math.max(m.resetAt, c.since)

/** Checks and writes one step of a customer's card. Starts over if another device wrote first. */
async function step(m: Member, since: number, decide: (card: Card, now: number) => EventBody | Promise<EventBody>) {
  for (let i = 0; i < 5; i++) {
    const events = await db.memberEvents(m.code)
    const now = Date.now()
    const body = await decide(fold(events, since), now)
    const e = { ...body, m: m.code, seq: Math.max(0, ...events.map((x) => x.seq)) + 1, at: now } as YaanEvent
    if (await db.addEvent(e)) return e
  }
  throw new Refused('มีการบันทึกพร้อมกัน ลองอีกครั้ง', 409)
}

/* --------------------------- customers --------------------------- */

export async function openCard(lineId: string, name: unknown): Promise<Member> {
  const nick = text(name, 30)
  if (!nick) throw new Refused('ใส่ชื่อเล่นก่อน')
  for (let i = 0; i < 20; i++) {
    const m: Member = {
      code: String(randomInt(100_000, 1_000_000)), lineId, name: nick, consentAt: Date.now(), consentVersion: CONSENT_VERSION,
      resetAt: 0, prevResetAt: 0, deletedAt: 0,
    }
    if (await db.addMember(m)) return m
    const mine = await db.getMemberByLine(lineId) // tapped twice
    if (mine) return mine
  }
  throw new Error('no free member code')
}

/** Removes who the customer is and keeps the anonymous counts that shops rely on. */
export const closeCard = (m: Member) => db.saveMember({ ...m, lineId: null, name: 'ลบบัตรแล้ว', deletedAt: Date.now() })

const brief = (s: Shop) => ({ id: s.id, name: s.name, right: s.right, type: s.type, zone: s.zone, min: s.min })

export async function cardView(m: Member) {
  const [events, shops, cfg] = await Promise.all([db.memberEvents(m.code), db.getShops(), db.getConfig()])
  const now = Date.now()
  const card = fold(events, sinceOf(m, cfg))
  const by = (id: string) => brief(shops.find((s) => s.id === id)!)
  const offer = openOffers(card, now)[0]
  return {
    code: m.code,
    name: m.name,
    offer: offer ? { id: offer.id, from: by(offer.from).name, shops: offer.shops.map(by) } : null,
    held: heldRights(card, now).map((r) => ({ id: r.id, exp: r.exp, shop: by(r.to) })),
    shops: shops.filter((s) => isLive(s, cfg.wave) || card.stamps[s.id]).map((s) => ({ ...brief(s), stamped: Boolean(card.stamps[s.id]) })),
    prizes: TIERS.map((t) => ({ tier: t, prize: cfg[`p${t}`], got: Boolean(card.prizes[t]) })),
  }
}

export async function pick(m: Member, b: Record<string, unknown>) {
  const cfg = await db.getConfig()
  await step(m, sinceOf(m, cfg), (card, now) => {
    const offer = Number(b.offer)
    if (b.action === 'skip') {
      if (!openOffers(card, now).some((o) => o.id === offer)) throw new Refused('สิทธิ์นี้เลือกไปแล้วหรือหมดอายุแล้ว')
      return { t: 'skip', offer }
    }
    const shop = text(b.shop, 40)
    const swap = b.swap === undefined ? undefined : Number(b.swap)
    const problem = pickProblem(card, offer, shop, swap, now)
    if (problem) throw new Refused(problem)
    return { t: 'pick', shop, offer, ...(swap === undefined ? {} : { swap }) }
  })
}

/* ----------------------------- shops ----------------------------- */

const voidedIn = (events: YaanEvent[]) => new Set(events.flatMap((e) => (e.t === 'void' ? [`${e.m}/${e.target}`] : [])))

async function weekLoad(cfg: Config): Promise<Load> {
  const events = await db.eventsSince(Math.max(Date.now() - 7 * DAY, cfg.since))
  const gone = voidedIn(events)
  const load: Load = { given: {}, received: {} }
  for (const e of events) {
    if (e.t === 'pick') load.given[e.shop] = (load.given[e.shop] ?? 0) + 1
    if (e.t === 'visit' && e.usedFrom && !gone.has(`${e.m}/${e.seq}`)) load.received[e.shop] = (load.received[e.shop] ?? 0) + 1
  }
  return load
}

async function customer(code: unknown) {
  const m = await db.getMember(text(code, 6))
  if (!m || m.deletedAt) throw new Refused('ไม่พบรหัสนี้ ให้ลูกค้าเปิดบัตรแล้วเช็กรหัสอีกครั้ง', 404)
  return m
}

/** What the till shows before the purchase is saved. */
export async function lookUp(shopId: string, code: unknown) {
  const [m, shops, cfg] = await Promise.all([customer(code), db.getShops(), db.getConfig()])
  const now = Date.now()
  const card = fold(await db.memberEvents(m.code), sinceOf(m, cfg))
  const right = heldRights(card, now).find((r) => r.to === shopId)
  return {
    code: m.code,
    name: m.name,
    right: right ? { id: right.id, from: shops.find((s) => s.id === right.from)!.name } : null,
    today: visitedToday(card, shopId, now),
  }
}

export async function recordVisit(shopId: string, b: Record<string, unknown>) {
  const [m, shops, cfg, load] = await Promise.all([customer(b.code), db.getShops(), db.getConfig(), db.getConfig().then(weekLoad)])
  const shop = shops.find((s) => s.id === shopId)!
  const bill = whole(b.bill, 1, 1_000_000)
  if (!isLive(shop, cfg.wave)) throw new Refused('ร้านนี้ยังไม่เปิดในรอบนี้ หรือพักร้านอยู่')
  if (bill === null) throw new Refused('ใส่ยอดบิลเป็นจำนวนเต็ม')
  if (bill < shop.min) throw new Refused(`ยอดไม่ถึงขั้นต่ำ ${shop.min} บาท`)
  const e = await step(m, sinceOf(m, cfg), (card, now) => {
    if (visitedToday(card, shopId, now)) throw new Refused('วันนี้ร้านนี้ให้แสตมป์แล้ว บันทึกได้อีกครั้งพรุ่งนี้')
    const right = heldRights(card, now).find((r) => r.to === shopId)
    // The staff hand over what the screen showed, so it must still be true when we save.
    if ((right?.id ?? null) !== (b.right ?? null)) throw new Refused('สิทธิ์ของลูกค้าเพิ่งเปลี่ยน ใส่รหัสใหม่อีกครั้ง', 409)
    if (right && typeof b.isNew !== 'boolean') throw new Refused('เลือกก่อนว่าลูกค้าเคยมาร้านนี้ไหม')
    const offer = suggest(card, shop, shops, cfg.wave, load, now)
    return { t: 'visit', shop: shopId, bill, offer, ...(right ? { use: right.id, usedFrom: right.from, isNew: b.isNew as boolean } : {}) }
  })
  return { offer: (e.t === 'visit' ? e.offer : []).map((id) => shops.find((s) => s.id === id)!.name) }
}

export async function cancelVisit(shopId: string, b: Record<string, unknown>) {
  const [m, cfg] = await Promise.all([customer(b.code), db.getConfig()])
  await step(m, sinceOf(m, cfg), (card, now) => {
    const target = Number(b.visit)
    const problem = voidProblem(card, target, shopId, now)
    if (problem) throw new Refused(problem)
    const from = card.visits.find((v) => v.id === target)?.right?.from
    return { t: 'void', shop: shopId, target, ...(from ? { usedFrom: from } : {}) }
  })
}

export async function shopView(shopId: string) {
  const [shops, cfg] = await Promise.all([db.getShops(), db.getConfig()])
  const shop = shops.find((s) => s.id === shopId)!
  const events = await db.eventsSince(Math.max(bkkDayStart(Date.now()) - 1, cfg.since), shopId)
  const people = new Map((await db.listMembers([...new Set(events.map((e) => e.m))])).map((m) => [m.code, m]))
  const gone = voidedIn(events)
  const visits = events.flatMap((e) =>
    e.t === 'visit' && !gone.has(`${e.m}/${e.seq}`) && e.at > (people.get(e.m)?.resetAt ?? 0) ? [e] : [],
  )
  const here = visits.filter((v) => v.shop === shopId).sort((a, b) => b.at - a.at)
  return {
    shop: { ...brief(shop), live: isLive(shop, cfg.wave) },
    bills: here.length,
    received: here.filter((v) => v.usedFrom).length,
    sent: visits.filter((v) => v.usedFrom === shopId).length,
    latest: here.slice(0, 8).map((v) => ({
      code: v.m, id: v.seq, name: people.get(v.m)?.name ?? '', bill: v.bill, at: v.at,
      from: v.usedFrom ? shops.find((s) => s.id === v.usedFrom)!.name : null,
    })),
  }
}

/* ------------------------------ team ----------------------------- */

export async function teamView() {
  const [members, events, shops, cfg, keys] = await Promise.all([
    db.listMembers(), db.eventsSince(0), db.getShops(), db.getConfig(), db.getShopKeyHashes(),
  ])
  const now = Date.now()
  const week = now - 7 * DAY
  const own = Map.groupBy(events, (e) => e.m)
  const cards = members.map((m) => ({ m, card: fold(own.get(m.code) ?? [], sinceOf(m, cfg)) }))
  const rights = cards.flatMap((c) => c.card.rights)
  const visits = cards.flatMap((c) => c.card.visits)
  const used = rights.filter((r) => r.st === 'used')
  const live = shops.filter((s) => isLive(s, cfg.wave))
  const start = visits.reduce((a, v) => Math.min(a, v.at), now)
  const days = Math.max(1, Math.ceil((now - start) / DAY))
  return {
    storage: db.usingSupabase ? 'supabase' : 'memory',
    config: { wave: cfg.wave, p4: cfg.p4, p6: cfg.p6, p10: cfg.p10 },
    canUndoReset: cfg.since > 0 && cfg.since !== cfg.prevSince,
    resetAt: cfg.since,
    cards: members.filter((m) => !m.deletedAt).length,
    picked: rights.length,
    used: used.length,
    fresh: used.filter((r) => r.isNew).length,
    sameDay: used.filter((r) => bkkDay(r.at) === bkkDay(r.usedAt!)).length,
    week: { used: used.filter((r) => r.usedAt! > week).length, fresh: used.filter((r) => r.usedAt! > week && r.isNew).length, from: week, to: now },
    gate: {
      activeToday: new Set(visits.filter((v) => bkkDay(v.at) === bkkDay(now)).map((v) => v.shop)).size,
      live: live.length,
      perShopDay: rights.length / days / Math.max(1, live.length),
    },
    shops: shops.map((s) => {
      const received = used.filter((r) => r.to === s.id)
      const sent = used.filter((r) => r.from === s.id)
      const weekReceived = received.filter((r) => r.usedAt! > week).length
      return {
        ...s, live: isLive(s, cfg.wave), hasKey: Boolean(keys[s.id]),
        sent: sent.length, received: received.length, fresh: received.filter((r) => r.isNew).length,
        weekSent: sent.filter((r) => r.usedAt! > week).length, weekReceived,
        quiet: isLive(s, cfg.wave) && start < week && !weekReceived,
      }
    }),
    topTierLeft: TOP_TIER_LIMIT - cards.filter((c) => c.card.prizes[10]).length,
    due: cards.filter((c) => !c.m.deletedAt).flatMap((c) => duePrizes(c.card).map((tier) => ({ code: c.m.code, name: c.m.name, tier }))),
  }
}

export async function teamAction(b: Record<string, unknown>): Promise<object> {
  const cfg = await db.getConfig()
  switch (b.action) {
    case 'shop': {
      const id = knownShop(b.id)
      const name = text(b.name, 60)
      const right = text(b.right, 80)
      const min = whole(b.min, 1, 100_000)
      const cap = whole(b.cap, 0, 10_000)
      if (!name || !right || min === null || cap === null) throw new Refused('ใส่ชื่อร้าน สิทธิ์ ยอดขั้นต่ำ และจำนวนต่อสัปดาห์ให้ครบ')
      await db.saveShop(id, { name, menu: text(b.menu, 60), right, min, cap, open: b.open !== false })
      return {}
    }
    case 'key': {
      const id = knownShop(b.id)
      const key = newShopKey()
      await db.saveShopKeyHash(id, hashShopKey(id, key))
      return { key } // shown once; only its hash is stored
    }
    case 'wave':
      if (b.wave !== 1 && b.wave !== 2) throw new Refused('โซนไม่ถูกต้อง')
      await db.saveConfig({ ...cfg, wave: b.wave })
      return {}
    case 'prizes':
      await db.saveConfig({ ...cfg, p4: text(b.p4, 80), p6: text(b.p6, 80), p10: text(b.p10, 80) })
      return {}
    case 'prize': {
      const m = await customer(b.code)
      const tier = TIERS.find((t) => t === b.tier)
      if (tier === 10 && (await teamView()).topTierLeft <= 0) throw new Refused(`รางวัลขั้น 10 ร้านครบ ${TOP_TIER_LIMIT} ชิ้นแล้ว`)
      await step(m, sinceOf(m, cfg), (card) => {
        if (!tier || !duePrizes(card).includes(tier)) throw new Refused('ลูกค้ายังไม่ถึงรางวัลนี้ หรือรับไปแล้ว')
        return { t: 'prize', tier }
      })
      return {}
    }
    // A reset hides earlier events instead of deleting them, so it can be undone.
    case 'reset': {
      if (b.code) {
        const m = await customer(b.code)
        await db.saveMember({ ...m, resetAt: Date.now(), prevResetAt: m.resetAt })
      } else {
        if (b.confirm !== 'รีเซ็ต') throw new Refused('พิมพ์คำว่า รีเซ็ต เพื่อยืนยัน')
        await db.saveConfig({ ...cfg, since: Date.now(), prevSince: cfg.since })
      }
      return {}
    }
    case 'undoReset':
      if (b.code) {
        const m = await customer(b.code)
        await db.saveMember({ ...m, resetAt: m.prevResetAt })
      } else await db.saveConfig({ ...cfg, since: cfg.prevSince })
      return {}
    default:
      throw new Refused('unknown action')
  }
}

function knownShop(id: unknown) {
  const s = PLAN.find((p) => p.id === id)
  if (!s) throw new Refused('ไม่พบร้านนี้', 404)
  return s.id
}
