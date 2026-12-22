'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, messageOf, Modal } from '@/lib/yaan/client'
import { TYPES, type Shop } from '@/lib/yaan/rules'

type ShopRow = Shop & {
  live: boolean; hasKey: boolean; sent: number; received: number; fresh: number; weekSent: number; weekReceived: number; quiet: boolean
}
type View = {
  storage: 'supabase' | 'memory'
  config: { wave: number; p4: string; p6: string; p10: string }
  canUndoReset: boolean
  resetAt: number
  cards: number
  picked: number
  used: number
  fresh: number
  sameDay: number
  week: { used: number; fresh: number; from: number; to: number }
  gate: { activeToday: number; live: number; perShopDay: number }
  shops: ShopRow[]
  topTierLeft: number
  due: { code: string; name: string; tier: number }[]
}

const STORE = 'yaan-team-key'
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–')
const date = (t: number) => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })

function summary(v: View) {
  const live = v.shops.filter((s) => s.live)
  const lines = live.filter((s) => s.weekReceived || s.weekSent).map((s) => `${s.name}: รับ ${s.weekReceived} ส่ง ${s.weekSent}`)
  const none = live.filter((s) => !s.weekReceived).map((s) => s.name)
  return [
    `สรุป YaanPass สามย่าน ${date(v.week.from)} – ${date(v.week.to)}`,
    `ลูกค้าเดินข้ามร้าน ${v.week.used} ครั้ง เป็นลูกค้าใหม่ ${v.week.fresh} คน`,
    '',
    ...(lines.length ? lines : ['สัปดาห์นี้ยังไม่มีการใช้สิทธิ์']),
    ...(none.length && lines.length ? ['', `ร้านที่ระบบจะเสนอก่อนสัปดาห์หน้า: ${none.join(', ')}`] : []),
  ].join('\n')
}

export default function Page() {
  const [key, setKey] = useState('')
  const [view, setView] = useState<View | null>(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<ShopRow | null>(null)
  const [newKey, setNewKey] = useState<{ shop: ShopRow; key: string } | null>(null)
  const [resetting, setResetting] = useState(false)
  const started = useRef(false)

  const load = useCallback(async (k: string) => {
    try {
      setView(await api<View>('team', undefined, { 'x-yaan-key': k }))
      sessionStorage.setItem(STORE, k)
      setError('')
    } catch (e) {
      setError(messageOf(e))
      if (e instanceof ApiError && e.status === 401) sessionStorage.removeItem(STORE)
    }
  }, [])

  useEffect(() => {
    if (started.current) return
    started.current = true
    const k = sessionStorage.getItem(STORE)
    if (k) {
      setKey(k)
      void load(k)
    }
  }, [load])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(t)
  }, [toast])

  /** Returns the answer, or null after showing what went wrong. */
  async function act(body: object, saved: string) {
    setBusy(true)
    setError('')
    try {
      const r = await api<{ view: View; key?: string }>('team', body, { 'x-yaan-key': key })
      setView(r.view)
      setToast(saved)
      return r
    } catch (e) {
      setError(messageOf(e))
      return null
    } finally {
      setBusy(false)
    }
  }
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => setToast('คัดลอกแล้ว'), () => setToast('คัดลอกไม่ได้ เลือกข้อความเองแล้วคัดลอก'))

  if (!view)
    return (
      <main>
        <h1>YaanPass ทีมกลาง</h1>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void load(key) }}>
          <label>รหัสทีมกลาง<input type="password" value={key} onChange={(e) => setKey(e.target.value)} required autoComplete="current-password" /></label>
          {error && <p className="w" role="alert">{error}</p>}
          <button>เข้าสู่ระบบ</button>
        </form>
      </main>
    )

  const c = view.config
  return (
    <>
      <header className="bar wide"><div>
        <h1>YaanPass ทีมกลาง</h1>
        <button className="quiet small" onClick={() => void load(key)}>โหลดข้อมูลล่าสุด</button>
      </div></header>
    <main className="wide">
      {view.storage === 'memory' && <p className="out">โหมดลอง: ข้อมูลอยู่ในหน่วยความจำ จะหายเมื่อปิดเซิร์ฟเวอร์</p>}
      {error && !editing && !resetting && <p className="out w" role="alert">{error}</p>}

      <section className="kpi">
        {([
          [view.cards, 'บัตรลูกค้า'],
          [view.picked, 'สิทธิ์ที่ลูกค้าเลือก'],
          [view.used, 'ใช้ที่ร้านถัดไปแล้ว'],
          [pct(view.used, view.picked), 'อัตราใช้จริง (เป้า 15%)'],
          [pct(view.fresh, view.used), 'เป็นลูกค้าใหม่ (เป้า 60%)'],
          [pct(view.sameDay, view.used), 'ไปต่อในวันเดียวกัน'],
        ] as const).map(([n, label]) => <div key={label}><b className="big">{n}</b>{label}</div>)}
      </section>

      <section className="stack">
        <h2>รอบของซีซัน</h2>
        <p>ร้านที่บันทึกวันนี้ <b>{view.gate.activeToday} จาก {view.gate.live}</b> (เป้า 8 จาก 10 ทุกวัน) · สิทธิ์ต่อร้านต่อวัน <b>{view.gate.perShopDay.toFixed(1)}</b> (เป้า 5)</p>
        <div className="row">
          <span>{c.wave === 1 ? 'เปิดอยู่: โซน 1' : 'เปิดอยู่: ทั้ง 2 โซน'}</span>
          <button className={c.wave === 1 ? '' : 'quiet'} disabled={busy} onClick={() => void act({ action: 'wave', wave: c.wave === 1 ? 2 : 1 }, 'เปลี่ยนรอบแล้ว')}>
            {c.wave === 1 ? 'เปิดโซน 2 ให้ครบ 20 ร้าน' : 'กลับไปเปิดเฉพาะโซน 1'}
          </button>
        </div>
      </section>

      <section>
        <h2>ร้าน</h2>
        <table className="shops">
          <thead><tr><th>ร้าน</th><th>สิทธิ์</th><th className="n">ส่ง</th><th className="n">รับ</th><th className="n">ลูกค้าใหม่</th><th>สถานะ</th><th /></tr></thead>
          <tbody>
            {view.shops.map((s) => (
              <tr key={s.id}>
                <td className="full"><b>{s.name}</b><br /><span className="d">{TYPES[s.type]}{s.menu && ` · ${s.menu}`} · โซน {s.zone}</span></td>
                <td className="full">{s.right}<br /><span className="d">ขั้นต่ำ {s.min} บาท</span></td>
                <td className="n" data-l="ส่ง">{s.sent}</td>
                <td className="n" data-l="รับ">{s.received}</td>
                <td className="n" data-l="ใหม่">{s.fresh}</td>
                <td className="full">{!s.open ? 'พักร้าน' : !s.live ? 'รอรอบสอง' : s.quiet ? <span className="w">ไม่มีใครมา 7 วัน</span> : 'เปิด'}{!s.hasKey && <><br /><span className="d">ยังไม่มีรหัสร้าน</span></>}</td>
                <td className="full"><button className="quiet small" onClick={() => { setError(''); setEditing(s) }} aria-label={`แก้ ${s.name}`}>แก้</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="stack">
        <h2>ข้อความสรุปทุกวันจันทร์</h2>
        <pre>{summary(view)}</pre>
        <div><button onClick={() => void copy(summary(view))}>คัดลอกข้อความ</button></div>
      </section>

      <section className="stack">
        <h2>ของรางวัล</h2>
        <form className="stack" key={`${c.p4}|${c.p6}|${c.p10}`} onSubmit={(e) => {
          e.preventDefault()
          void act({ action: 'prizes', ...Object.fromEntries(new FormData(e.currentTarget)) }, 'บันทึกรางวัลแล้ว')
        }}>
          {([4, 6, 10] as const).map((t) => (
            <label key={t}>ครบ {t} ร้าน{t === 10 && ` (เหลือ ${view.topTierLeft} ชิ้น)`}<input name={`p${t}`} defaultValue={c[`p${t}`]} placeholder="ยังไม่กำหนด" maxLength={80} /></label>
          ))}
          <div><button disabled={busy}>บันทึกรางวัล</button></div>
        </form>
        {view.due.length ? (
          <ul className="list">
            {view.due.map((d) => (
              <li key={d.code + d.tier}>
                <span><b>{d.name}</b> ({d.code}) ครบ {d.tier} ร้าน</span>
                {d.tier === 10 && view.topTierLeft <= 0 ? <span className="w">ของหมดแล้ว</span> : <button className="small" disabled={busy} onClick={() => void act({ action: 'prize', code: d.code, tier: d.tier }, 'บันทึกการส่งมอบแล้ว')}>ส่งมอบแล้ว</button>}
              </li>
            ))}
          </ul>
        ) : <p className="d">ยังไม่มีลูกค้าที่รอรับรางวัล</p>}
      </section>

      <section className="stack">
        <h2>รีเซ็ตข้อมูล</h2>
        <p className="d">เริ่มนับใหม่ทั้งแสตมป์ สิทธิ์ และยอดร้าน บัตรลูกค้ากับข้อมูลร้านยังอยู่ และกู้คืนได้</p>
        <div className="row">
          <button className="danger" onClick={() => { setError(''); setResetting(true) }}>รีเซ็ตข้อมูล</button>
          {view.canUndoReset && <button className="quiet" disabled={busy} onClick={() => void act({ action: 'undoReset' }, 'กู้คืนแล้ว')}>กู้คืนการรีเซ็ตวันที่ {date(view.resetAt)}</button>}
        </div>
      </section>

      {editing && (
        <Modal onClose={() => setEditing(null)}>
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const body = { name: f.get('name'), menu: f.get('menu'), right: f.get('right'), min: Number(f.get('min')), cap: Number(f.get('cap')), open: f.get('open') === 'on' }
            if (await act({ action: 'shop', id: editing.id, ...body }, 'บันทึกร้านแล้ว')) setEditing(null)
          }}>
            <h2>แก้ข้อมูลร้าน</h2>
            <label>ชื่อร้าน<input name="name" defaultValue={editing.name} required maxLength={60} /></label>
            <label>เมนูหลัก<input name="menu" defaultValue={editing.menu} maxLength={60} /></label>
            <label>สิทธิ์ที่ให้ลูกค้าจากร้านอื่น<input name="right" defaultValue={editing.right} required maxLength={80} /></label>
            <label>ยอดขั้นต่ำ (บาท)<input name="min" type="number" min={1} defaultValue={editing.min} required /></label>
            <label>รับสิทธิ์ได้ต่อสัปดาห์ (ใบ)<input name="cap" type="number" min={0} defaultValue={editing.cap} required /></label>
            <label className="check"><input name="open" type="checkbox" defaultChecked={editing.open} />ร้านร่วมโครงการอยู่</label>
            {error && <p className="w" role="alert">{error}</p>}
            <div className="row"><button disabled={busy}>บันทึก</button><button type="button" className="quiet" onClick={() => setEditing(null)}>ปิด</button></div>
            <hr />
            <p className="d">{editing.hasKey ? 'ถ้าสร้างรหัสใหม่ เครื่องเดิมของร้านจะหลุดออกทันที' : 'ร้านต้องมีรหัสก่อนจึงบันทึกการซื้อได้'}</p>
            <button type="button" className="quiet" disabled={busy} onClick={async () => {
              const r = await act({ action: 'key', id: editing.id }, 'สร้างรหัสแล้ว')
              if (r?.key) { setNewKey({ shop: editing, key: r.key }); setEditing(null) }
            }}>{editing.hasKey ? 'สร้างรหัสร้านใหม่' : 'สร้างรหัสร้าน'}</button>
          </form>
        </Modal>
      )}

      {newKey && (
        <Modal onClose={() => setNewKey(null)}>
          <div className="stack">
            <h2>รหัสของ {newKey.shop.name}</h2>
            <p className="big code">{newKey.key}</p>
            <p>ส่งลิงก์นี้ให้เจ้าของร้านคนเดียว เปิดด้วยเบราว์เซอร์ที่กล้องของเครื่องใช้ เช่น Safari หรือ Chrome แล้วเข้าสู่ระบบให้เอง</p>
            <pre>{`${location.origin}/yaan/shop#${newKey.shop.id}.${newKey.key}`}</pre>
            <p className="w">รหัสนี้แสดงครั้งเดียว</p>
            <div className="row">
              <button onClick={() => void copy(`${location.origin}/yaan/shop#${newKey.shop.id}.${newKey.key}`)}>คัดลอกลิงก์</button>
              <button className="quiet" onClick={() => setNewKey(null)}>ปิด</button>
            </div>
          </div>
        </Modal>
      )}

      {resetting && (
        <Modal onClose={() => setResetting(false)}>
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const code = String(f.get('code')).trim()
            if (await act(code ? { action: 'reset', code } : { action: 'reset', confirm: f.get('confirm') }, 'รีเซ็ตแล้ว')) setResetting(false)
          }}>
            <h2>รีเซ็ตข้อมูล</h2>
            <p>จะเริ่มนับใหม่: สิทธิ์ที่เลือก {view.picked} ใบ ใช้แล้ว {view.used} ใบ และแสตมป์ของลูกค้า {view.cards} คน</p>
            <label>รีเซ็ตลูกค้าคนเดียว ใส่รหัส 6 หลัก<input name="code" inputMode="numeric" maxLength={6} autoComplete="off" /></label>
            <label>หรือรีเซ็ตทุกคน พิมพ์ “รีเซ็ต”<input name="confirm" autoComplete="off" /></label>
            {error && <p className="w" role="alert">{error}</p>}
            <div className="row"><button className="danger" disabled={busy}>รีเซ็ต</button><button type="button" className="quiet" onClick={() => setResetting(false)}>ยกเลิก</button></div>
          </form>
        </Modal>
      )}
      {toast && <p className="toast" role="status">{toast}</p>}
    </main>
    </>
  )
}
