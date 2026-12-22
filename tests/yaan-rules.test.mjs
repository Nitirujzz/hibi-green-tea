// node --test tests/   (Node 22.18+ runs TypeScript files directly)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as r from '../src/lib/yaan/rules.ts'

const T0 = Date.parse('2027-03-02T05:00:00Z')
const HOUR = 3_600_000
const card = () => {
  let seq = 0
  const events = []
  const add = (e, at) => (events.push({ m: '1', seq: ++seq, at, ...e }), seq)
  return { events, add, fold: (since) => r.fold(events, since) }
}

test('the plan has 20 shops, 10 in each zone', () => {
  assert.equal(r.PLAN.length, 20)
  assert.equal(r.PLAN.filter((s) => s.zone === 1).length, 10)
})

test('A gives B, then C gives E: two stamps, two rights, credit to the right shop', () => {
  const c = card()
  const a = c.add({ t: 'visit', shop: 'A', bill: 100, offer: ['B', 'X'] }, T0)
  c.add({ t: 'pick', shop: 'B', offer: a }, T0 + 1)
  const cc = c.add({ t: 'visit', shop: 'C', bill: 100, offer: ['E', 'Y'] }, T0 + HOUR)
  c.add({ t: 'pick', shop: 'E', offer: cc }, T0 + HOUR + 1)
  assert.deepEqual(r.heldRights(c.fold(), T0 + 2 * HOUR).map((x) => x.to), ['B', 'E'])
  assert.deepEqual(Object.keys(c.fold().stamps), ['A', 'C'])
  c.add({ t: 'visit', shop: 'B', bill: 100, offer: [], use: a, usedFrom: 'A', isNew: true }, T0 + 3 * HOUR)
  const used = c.fold().rights.filter((x) => x.st === 'used')
  assert.deepEqual(used.map((x) => [x.from, x.to, x.isNew]), [['A', 'B', true]])
})

test('a third right needs a swap', () => {
  const c = card()
  for (const [s, to] of [['A', 'B'], ['C', 'E']]) c.add({ t: 'pick', shop: to, offer: c.add({ t: 'visit', shop: s, bill: 1, offer: [to] }, T0) }, T0 + 1)
  const v = c.add({ t: 'visit', shop: 'D', bill: 1, offer: ['F'] }, T0 + 2)
  assert.match(r.pickProblem(c.fold(), v, 'F', undefined, T0 + 3), /ไม่เกิน 2/)
  assert.equal(r.pickProblem(c.fold(), v, 'F', 1, T0 + 3), null)
  assert.ok(r.pickProblem(c.fold(), v, 'Z', 1, T0 + 3))
  c.add({ t: 'pick', shop: 'F', offer: v, swap: 1 }, T0 + 3)
  assert.deepEqual(r.heldRights(c.fold(), T0 + 4).map((x) => x.to), ['E', 'F'])
})

test('rights end 7 days after the purchase', () => {
  const c = card()
  const v = c.add({ t: 'visit', shop: 'A', bill: 1, offer: ['B'] }, T0)
  c.add({ t: 'pick', shop: 'B', offer: v }, T0 + 6 * r.DAY)
  assert.equal(r.heldRights(c.fold(), T0 + 7 * r.DAY).length, 1)
  assert.equal(r.heldRights(c.fold(), T0 + 7 * r.DAY + 1).length, 0)
})

test('cancelling gives the right back, but only for the latest visit, by that shop, that day', () => {
  const c = card()
  const v = c.add({ t: 'visit', shop: 'A', bill: 1, offer: ['B'] }, T0)
  c.add({ t: 'pick', shop: 'B', offer: v }, T0 + 1)
  const w = c.add({ t: 'visit', shop: 'B', bill: 1, offer: ['C'], use: v }, T0 + 2)
  assert.ok(r.voidProblem(c.fold(), v, 'A', T0 + 3))
  assert.ok(r.voidProblem(c.fold(), w, 'A', T0 + 3))
  assert.ok(r.voidProblem(c.fold(), w, 'B', T0 + r.DAY))
  assert.equal(r.voidProblem(c.fold(), w, 'B', T0 + 3), null)
  c.add({ t: 'void', shop: 'B', target: w }, T0 + 3)
  assert.deepEqual(r.heldRights(c.fold(), T0 + 4).map((x) => x.to), ['B'])
  assert.deepEqual(Object.keys(c.fold().stamps), ['A'])
})

test('the day changes at midnight in Bangkok', () => {
  const c = card()
  c.add({ t: 'visit', shop: 'A', bill: 1, offer: [] }, Date.parse('2027-03-02T16:59:00Z'))
  assert.equal(r.visitedToday(c.fold(), 'A', Date.parse('2027-03-02T16:59:59Z')), true)
  assert.equal(r.visitedToday(c.fold(), 'A', Date.parse('2027-03-02T17:00:00Z')), false)
})

test('a reset hides earlier events and can be undone', () => {
  const c = card()
  c.add({ t: 'visit', shop: 'A', bill: 1, offer: [] }, T0)
  assert.deepEqual(c.fold(T0).stamps, {})
  assert.ok(c.fold(0).stamps.A)
})

test('offers: two types, same zone, starved shop first, no full or visited shops', () => {
  const c = card()
  c.add({ t: 'visit', shop: 'z1-sweet-1', bill: 1, offer: [] }, T0)
  const food = r.PLAN.find((s) => s.id === 'z1-food-1')
  const load = { given: { 'z1-cafe-1': 40 }, received: { 'z1-ice-1': 1 } }
  for (let i = 0; i < 50; i++) {
    const out = r.suggest(c.fold(), food, r.PLAN, 2, load, T0 + 1).map((id) => r.PLAN.find((s) => s.id === id))
    assert.equal(out.length, 2)
    assert.notEqual(out[0].type, out[1].type)
    assert.ok(out.every((s) => s.zone === 1 && s.type !== 'food' && !['z1-cafe-1', 'z1-sweet-1'].includes(s.id)))
    assert.ok(out.every((s) => s.id !== 'z1-ice-1'), 'a shop that already received customers waits')
  }
  assert.ok(r.suggest(c.fold(), food, r.PLAN, 1, load, T0).every((id) => id.startsWith('z1')))
})
