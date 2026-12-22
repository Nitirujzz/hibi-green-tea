'use client'

// The till. Staff scan the customer's QR with the phone's own camera, which opens this page with ?c=CODE.
// The team's link signs the phone in: /yaan/shop#SHOP_ID.KEY (after # so it never reaches server logs).

import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, messageOf } from '@/lib/yaan/client'
import { PLAN } from '@/lib/yaan/rules'

type View = {
  shop: { id: string; name: string; right: string; min: number; live: boolean }
  bills: number
  received: number
  sent: number
  latest: { code: string; id: number; name: string; bill: number; at: number; from: string | null }[]
}
type Found = { code: string; name: string; right: { id: number; from: string } | null; today: boolean }

const time = (t: number) => new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })

export default function Page() {
  const [view, setView] = useState<View | null>(null)
  const [state, setState] = useState<'loading' | 'login' | 'ready'>('loading')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [bill, setBill] = useState('')
  const [isNew, setIsNew] = useState<boolean | null>(null)
  const [found, setFound] = useState<Found | null>(null)
  const [done, setDone] = useState<{ name: string; offer: string[] } | null>(null)
  const [shopId, setShopId] = useState('')
  const [key, setKey] = useState('')
  const billRef = useRef<HTMLInputElement>(null)
  const started = useRef(false)

  const load = useCallback(async () => {
    try {
      setView(await api<View>('shop'))
      setState('ready')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState('login')
      else setError(messageOf(e))
    }
  }, [])

  const signIn = useCallback(async (shop: string, k: string) => {
    setBusy(true)
    setError('')
    try {
      await api('shop/login', { shop, key: k })
      setKey('')
      await load()
    } catch (e) {
      setError(messageOf(e))
      setState('login')
    } finally {
      setBusy(false)
    }
  }, [load])

  useEffect(() => {
    if (started.current) return
    started.current = true
    const scanned = new URLSearchParams(location.search).get('c')
    const [shop, k] = location.hash.slice(1).split('.')
    if (scanned && /^\d{6}$/.test(scanned)) setCode(scanned)
    history.replaceState(null, '', location.pathname)
    if (shop && k) void signIn(shop, k)
    else void load()
  }, [load, signIn])

  // Look the customer up as soon as the code is complete.
  useEffect(() => {
    setFound(null)
    setIsNew(null)
    if (state !== 'ready' || code.length !== 6) return
    let stop = false
    setError('')
    api<Found>(`shop?code=${code}`).then(
      (f) => {
        if (stop) return
        setFound(f)
        billRef.current?.focus()
      },
      (e) => !stop && setError(messageOf(e)),
    )
    return () => { stop = true }
  }, [code, state])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!found || busy) return
    setBusy(true)
    setError('')
    try {
      const r = await api<{ offer: string[] }>('shop', { action: 'visit', code: found.code, bill: Number(bill), right: found.right?.id ?? null, ...(found.right ? { isNew } : {}) })
      setDone({ name: found.name, offer: r.offer })
      setCode('')
      setBill('')
    } catch (err) {
      setError(messageOf(err))
      if (err instanceof ApiError && err.status === 409) setCode('')
    }
    await load()
    setBusy(false)
  }

  async function cancel(v: View['latest'][number]) {
    setBusy(true)
    setError('')
    setDone(null)
    try {
      await api('shop', { action: 'void', code: v.code, visit: v.id })
    } catch (e) {
      setError(messageOf(e))
    }
    await load()
    setBusy(false)
  }

  if (state === 'loading')
    return <main><h1>YaanPass สำหรับร้าน</h1>{error ? <p className="w" role="alert">{error}</p> : <p role="status">กำลังโหลด…</p>}</main>

  if (state === 'login' || !view)
    return (
      <main>
        <div>
          <h1>YaanPass สำหรับร้าน</h1>
          <p>ใส่รหัสร้านครั้งเดียว เครื่องนี้จะจำไว้ 60 วัน</p>
        </div>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void signIn(shopId, key) }}>
          <label>
            ร้าน
            <select value={shopId} onChange={(e) => setShopId(e.target.value)} required>
              <option value="">เลือกร้าน</option>
              {PLAN.map((s) => <option key={s.id} value={s.id}>{s.name} (โซน {s.zone})</option>)}
            </select>
          </label>
          <label>
            รหัสร้าน 10 ตัว
            <input value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} required autoComplete="off" autoCapitalize="characters" />
          </label>
          {error && <p className="w" role="alert">{error}</p>}
          <button disabled={busy}>เข้าสู่ระบบ</button>
        </form>
        <p className="d">ถ้าทีมกลางส่งลิงก์ของร้านมาให้ เปิดลิงก์นั้นได้เลย ไม่ต้องใส่รหัส ลูกค้าให้เปิดบัตรจาก LINE</p>
      </main>
    )

  const amount = Number(bill)
  const short = view.shop.min - amount
  const ready = found && !found.today && view.shop.live && short <= 0 && (!found.right || isNew !== null)

  return (
    <>
    <header className="bar"><div>
      <h1>{view.shop.name}</h1>
      <p className="d">ขั้นต่ำ {view.shop.min} บาท · สิทธิ์ของร้าน: {view.shop.right}</p>
    </div></header>
    <main>
      {!view.shop.live && <p className="out w">ร้านนี้ยังไม่เปิดในรอบนี้ หรือพักร้านอยู่</p>}

      {done && (
        <div className="say" role="status">
          <p>บันทึกของ {done.name} แล้ว{done.offer.length > 0 && ' พูดกับลูกค้าว่า'}</p>
          {done.offer.length ? <q>เลือกไปต่อที่ {done.offer.join(' หรือ ')} ได้เลยนะคะ ใช้ได้ภายใน{' 7\u00a0วัน'}</q> : <p>ลูกค้าไปครบทุกร้านที่เปิดอยู่ จึงไม่มีร้านใหม่ให้เลือก</p>}
        </div>
      )}

      <form className="stack" onSubmit={save}>
        <label>
          รหัสลูกค้า 6 หลัก
          <input
            className="num" inputMode="numeric" autoComplete="off" maxLength={6} value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setDone(null) }}
          />
          <span className="d">หรือใช้กล้องของมือถือสแกน QR บนบัตรลูกค้า</span>
        </label>
        <label>
          ยอดบิล (บาท)
          <input ref={billRef} className="num" inputMode="numeric" autoComplete="off" maxLength={6} value={bill} onChange={(e) => setBill(e.target.value.replace(/\D/g, ''))} />
        </label>
        {error && <p className="w" role="alert">{error}</p>}
        {found && (
          <div className="out">
            <b>{found.name}</b>
            {found.today ? (
              <p className="w">วันนี้ร้านนี้ให้แสตมป์แล้ว บันทึกได้อีกครั้งพรุ่งนี้</p>
            ) : (
              <>
                {found.right ? (
                  <div className="give"><b>ให้สิทธิ์: {view.shop.right}</b><p>{found.right.from} ส่งมา</p></div>
                ) : (
                  <p>ไม่มีสิทธิ์ของร้านนี้ ให้แสตมป์อย่างเดียว</p>
                )}
                {bill !== '' && short > 0 && <p className="w">ขาดอีก {short} บาทจึงได้แสตมป์{found.right && 'และใช้สิทธิ์'}</p>}
                {found.right && (
                  <fieldset className="stack">
                    <legend>ถามลูกค้า: เคยมาร้านนี้ไหม</legend>
                    <div className="seg">
                      {[true, false].map((v) => (
                        <label key={String(v)}>
                          <input type="radio" name="new" checked={isNew === v} onChange={() => setIsNew(v)} />
                          {v ? 'มาครั้งแรก' : 'เคยมาแล้ว'}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </>
            )}
          </div>
        )}
        <div className="save"><button disabled={busy || !ready}>{found?.right ? 'ให้สิทธิ์และบันทึก' : 'บันทึกการซื้อ'}</button></div>
      </form>

      <section>
        <h2>วันนี้</h2>
        <div className="today" style={{ margin: '10px 0 14px' }}>
          <span><b>{view.bills}</b>บิล</span><span><b>{view.received}</b>รับจากร้านอื่น</span><span><b>{view.sent}</b>ส่งต่อสำเร็จ</span>
        </div>
        <ul className="list">
          {view.latest.map((v) => (
            <li key={`${v.code}-${v.id}`}>
              <span>{time(v.at)} {v.name} · {v.bill.toLocaleString('th-TH')} บาท{v.from && <span className="d"><br />ใช้สิทธิ์จาก {v.from}</span>}</span>
              <button className="quiet small" disabled={busy} onClick={() => void cancel(v)} aria-label={`ยกเลิกรายการของ ${v.name}`}>ยกเลิก</button>
            </li>
          ))}
        </ul>
      </section>
      <button className="link" onClick={async () => { await api('shop/login', { out: true }).catch(() => null); setView(null); setState('login') }}>ออกจากระบบร้านนี้</button>
    </main>
    </>
  )
}
