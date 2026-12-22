'use client'

// The customer's card, opened inside LINE (LIFF).

import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, messageOf, Modal, Qr, ShopIcon } from '@/lib/yaan/client'
import { DAY, MAX_HELD, TYPES, type ShopType } from '@/lib/yaan/rules'

type ShopInfo = { id: string; name: string; right: string; type: ShopType; zone: number; min: number }
type View = {
  code: string
  name: string
  offer: { id: number; from: string; shops: ShopInfo[] } | null
  held: { id: number; exp: number; shop: ShopInfo }[]
  shops: (ShopInfo & { stamped: boolean })[]
  prizes: { tier: number; prize: string; got: boolean }[]
}
type Liff = {
  init(o: { liffId: string }): Promise<void>
  isLoggedIn(): boolean
  isInClient(): boolean
  login(o?: { redirectUri?: string }): void
  logout(): void
  getIDToken(): string | null
}

function loadLiff(): Promise<Liff> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js'
    s.onload = () => resolve((window as unknown as { liff: Liff }).liff)
    s.onerror = () => reject(new ApiError('เชื่อมต่อ LINE ไม่ได้ ลองเปิดใหม่อีกครั้ง', 0))
    document.head.append(s)
  })
}

const date = (t: number) => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })

export default function CustomerCard({ liffId, demo }: { liffId: string; demo: boolean }) {
  const [view, setView] = useState<View | null>(null)
  const [join, setJoin] = useState<{ login: object; name: string } | null>(null)
  const [closed, setClosed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [swapTo, setSwapTo] = useState<{ offer: number; shop: string } | null>(null)
  const [zoom, setZoom] = useState(false)
  const [party, setParty] = useState<ShopInfo | null>(null)
  const started = useRef(false)
  const stamped = useRef<Set<string> | null>(null)

  // A stamp that was not there a moment ago: the shop just saved it, so celebrate.
  useEffect(() => {
    if (!view) return
    const now = view.shops.filter((s) => s.stamped)
    const fresh = stamped.current && now.find((s) => !stamped.current!.has(s.id))
    stamped.current = new Set(now.map((s) => s.id))
    if (fresh) {
      setZoom(false)
      setParty(fresh)
    }
  }, [view])

  const start = useCallback(async () => {
    setError('')
    try {
      return setView(await api<View>('me'))
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) return setError(messageOf(e))
    }
    try {
      let login: object
      let r: { needConsent?: boolean; name?: string }
      if (demo) {
        const id = localStorage.getItem('yaan-demo') || crypto.randomUUID()
        localStorage.setItem('yaan-demo', id)
        login = { demo: id }
        r = await api('login', login)
      } else {
        if (!liffId) return setError('ระบบ YaanPass ยังไม่ได้ตั้งค่า LINE')
        const liff = await loadLiff()
        await liff.init({ liffId })
        if (!liff.isLoggedIn()) return liff.login({ redirectUri: location.href })
        login = { idToken: liff.getIDToken() }
        try {
          r = await api('login', login)
          sessionStorage.removeItem('yaan-retry')
        } catch (e) {
          // LINE's ID token lasts an hour. In a normal browser we can ask for a new one, once.
          if (e instanceof ApiError && e.status === 401 && !liff.isInClient() && !sessionStorage.getItem('yaan-retry')) {
            sessionStorage.setItem('yaan-retry', '1')
            liff.logout()
            return liff.login({ redirectUri: location.href })
          }
          throw e
        }
      }
      if (r.needConsent) return setJoin({ login, name: r.name || '' })
      setView(await api<View>('me'))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'เข้าสู่ระบบ LINE ไม่สำเร็จ ปิดหน้านี้แล้วเปิดจาก LINE อีกครั้ง')
    }
  }, [demo, liffId])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void start()
  }, [start])

  // The shop saves the purchase on its own phone, so look for new stamps while the card is open.
  const open = Boolean(view)
  useEffect(() => {
    if (!open || busy) return
    let stop = false
    const refresh = async () => {
      if (document.hidden) return
      const v = await api<View>('me').catch(() => null)
      if (v && !stop) setView(v)
    }
    const timer = setInterval(refresh, 6000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      stop = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [open, busy])

  async function act(run: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await run()
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  const choose = (body: object) =>
    act(async () => {
      setSwapTo(null)
      setView(await api<View>('me', body))
    })

  if (closed)
    return (
      <Shell plain>
        <h1>ลบบัตรแล้ว</h1>
        <p>เราลบชื่อและบัญชี LINE ของคุณออกจากระบบแล้ว เปิดบัตรใหม่ได้ทุกเมื่อ</p>
      </Shell>
    )
  if (join)
    return (
      <Join
        name={join.name}
        busy={busy}
        error={error}
        onJoin={(name) =>
          act(async () => {
            await api('login', { ...join.login, consent: true, name })
            setView(await api<View>('me'))
            setJoin(null)
          })
        }
      />
    )
  if (!view)
    return (
      <Shell plain>
        <h1>YaanPass สามย่าน</h1>
        {error ? (
          <div className="sheet" role="alert">
            <p>{error}</p>
            <button onClick={() => void start()}>ลองอีกครั้ง</button>
          </div>
        ) : (
          <p role="status">กำลังเปิดบัตร…</p>
        )}
      </Shell>
    )

  const count = view.shops.filter((s) => s.stamped).length
  const next = view.prizes.find((p) => count < p.tier)
  const waiting = view.prizes.filter((p) => count >= p.tier && !p.got)
  const full = view.held.length >= MAX_HELD
  const swapping = view.offer && swapTo?.offer === view.offer.id ? swapTo : null
  const qr = `${location.origin}/yaan/shop?c=${view.code}`

  return (
    <Shell>
      <header className="top">
        <div>
          <p className="d">YaanPass สามย่าน</p>
          <h1>สวัสดี {view.name}</h1>
        </div>
        <div>
          <p>
            <b>ไปแล้ว {count} ร้าน</b>
            {next ? ` อีก ${next.tier - count} ร้านได้${next.prize || 'รางวัล'}` : ' ครบทุกขั้นแล้ว'}
          </p>
          <div className="track" aria-hidden="true" style={{ marginTop: 8 }}>
            {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < count ? 'on' : ''} />)}
          </div>
          <div className="marks" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => {
              const p = view.prizes.find((x) => x.tier === i + 1)
              return <span key={i} className={p && count >= p.tier ? 'on' : ''}>{p && p.tier}</span>
            })}
          </div>
        </div>
        <button className="qr" onClick={() => setZoom(true)}>
          <Qr text={qr} />
          <span>
            ให้พนักงานสแกน<br />หรือบอกรหัส
            <span className="big code" style={{ display: 'block', margin: '4px 0' }}>{view.code}</span>
            <span style={{ fontSize: 14, color: 'var(--dim)' }}>แตะเพื่อขยาย</span>
          </span>
        </button>
      </header>

      <div className="page">
        {error && <p className="out w" role="alert">{error}</p>}

        {view.offer && (
          <section className="stack">
            {swapping ? (
              <>
                <h2>ถือครบ {MAX_HELD} สิทธิ์แล้ว เปลี่ยนใบไหน</h2>
                <div className="picks">
                  {view.held.map((r) => (
                    <Choice key={r.id} shop={r.shop} disabled={busy} onClick={() => choose({ action: 'pick', ...swapping, swap: r.id })} />
                  ))}
                </div>
                <button className="quiet" onClick={() => setSwapTo(null)}>กลับไปเลือกร้าน</button>
              </>
            ) : (
              <>
                <div>
                  <h2>เลือกร้านต่อไป 1 ร้าน</h2>
                  <p className="d">ได้จาก {view.offer.from}{full && ' · ถือครบแล้ว ต้องเปลี่ยนใบเก่า'}</p>
                </div>
                <div className="picks">
                  {view.offer.shops.map((s) => (
                    <Choice
                      key={s.id}
                      shop={s}
                      disabled={busy}
                      onClick={() => (full ? setSwapTo({ offer: view.offer!.id, shop: s.id }) : choose({ action: 'pick', offer: view.offer!.id, shop: s.id }))}
                    />
                  ))}
                </div>
                {full && (
                  <button className="quiet" disabled={busy} onClick={() => choose({ action: 'skip', offer: view.offer!.id })}>
                    เก็บสิทธิ์เดิมทั้งสองใบ
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {waiting.length > 0 && (
          <section className="say">
            <h2>ถึงรางวัลแล้ว</h2>
            {waiting.map((p) => <p key={p.tier}>ครบ {p.tier} ร้าน{p.prize && `: ${p.prize}`}{p.tier === 10 && ' (จำกัด 50 ชิ้นแรก)'}</p>)}
            <p>แจ้งทีม YaanPass เพื่อรับของ</p>
          </section>
        )}

        <section className="stack">
          <h2>สิทธิ์ที่ถืออยู่ {view.held.length}/{MAX_HELD}</h2>
          {view.held.length === 0 && <p className="empty">ซื้อครบขั้นต่ำที่ร้านไหนก็ได้ แล้วเลือกสิทธิ์ไปลองร้านถัดไป</p>}
          {view.held.map((r) => {
            const left = Math.ceil((r.exp - Date.now()) / DAY)
            return (
              <div className="tix" key={r.id}>
                <div>
                  <span className="ico"><ShopIcon type={r.shop.type} /></span>
                  <div>
                    <h3>{r.shop.right}</h3>
                    <p>{r.shop.name}</p>
                    <p className="d">ซื้อครบ {r.shop.min} บาท · โซน {r.shop.zone}</p>
                  </div>
                </div>
                <div>
                  {left <= 1 ? <b>วันสุดท้าย</b> : <><span>เหลือ</span><b className="big">{left}</b><span>วัน</span></>}
                  <span>ถึง {date(r.exp)}</span>
                </div>
              </div>
            )
          })}
        </section>

        <section className="stack">
          <h2>สมุดแสตมป์</h2>
          <div className="stamps">
            {view.shops.map((s) => (
              <div key={s.id} className={s.stamped ? 'stamp on' : 'stamp'}>
                <i><ShopIcon type={s.type} /></i>
                {s.name}
                {s.stamped && <span className="sr-only"> ได้แสตมป์แล้ว</span>}
              </div>
            ))}
          </div>
        </section>

        <DeleteCard busy={busy} onDelete={() => act(async () => {
          await api('me', { action: 'delete' })
          setClosed(true)
        })} />
      </div>

      {zoom && (
        <Modal onClose={() => setZoom(false)}>
          <button className="stack" style={{ background: 'none', color: 'inherit', width: '100%', textAlign: 'center', padding: 0 }} onClick={() => setZoom(false)}>
            <Qr text={qr} />
            <span className="big" style={{ fontSize: 48, letterSpacing: '.08em' }}>{view.code}</span>
            <span>แตะเพื่อปิด</span>
          </button>
        </Modal>
      )}
      {party && !zoom && (
        <Modal onClose={() => setParty(null)}>
          <div className="stack party">
            <i><ShopIcon type={party.type} /></i>
            <h2>ได้แสตมป์ {party.name}</h2>
            <p>{view.offer ? 'เลือกร้านต่อไปรับสิทธิ์ได้เลย' : `ไปแล้ว ${count} ร้าน`}</p>
            <button className="pink" onClick={() => setParty(null)}>{view.offer ? 'เลือกร้านต่อไป' : 'ปิด'}</button>
          </div>
        </Modal>
      )}
    </Shell>
  )
}

function Choice({ shop, disabled, onClick }: { shop: ShopInfo; disabled: boolean; onClick: () => void }) {
  return (
    <button className="pink" disabled={disabled} onClick={onClick}>
      <span className="ico"><ShopIcon type={shop.type} /></span>
      <b>{shop.name}</b>
      <span>{shop.right}</span>
      <small>{TYPES[shop.type]} · โซน {shop.zone}</small>
    </button>
  )
}

function Shell({ children, plain }: { children: React.ReactNode; plain?: boolean }) {
  return <div className="card"><main className={plain ? 'plain' : ''}>{children}</main></div>
}

function Join({ name, busy, error, onJoin }: { name: string; busy: boolean; error: string; onJoin: (name: string) => void }) {
  const [nick, setNick] = useState(name)
  const [ok, setOk] = useState(false)
  return (
    <Shell plain>
      <div>
        <p className="d">YaanPass สามย่าน</p>
        <h1 style={{ fontSize: 32 }}>กินร้านหนึ่ง<br />ได้สิทธิ์ไปลองอีกร้าน</h1>
      </div>
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); onJoin(nick) }}>
        <label>
          ชื่อเล่นที่ให้ร้านเห็น
          <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={30} required autoComplete="off" />
        </label>
        <div className="out">
          <b>ข้อมูลที่เราเก็บ</b>
          <p>รหัสบัญชี LINE ชื่อเล่น ร้านที่ไป วันเวลา และยอดบิล ใช้เพื่อสะสมแสตมป์ ให้สิทธิ์ และสรุปผลของโครงการ</p>
          <p>ร้านที่คุณให้รหัสจะเห็นชื่อเล่นและสิทธิ์ของร้านนั้น ลบบัตรได้เองท้ายหน้าบัตร</p>
        </div>
        <label className="check">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span>ฉันยินยอมให้เก็บและใช้ข้อมูลตามนี้</span>
        </label>
        {error && <p className="w" role="alert">{error}</p>}
        <button className="pink" disabled={busy || !ok || !nick.trim()}>{busy ? 'กำลังเปิดบัตร…' : 'เปิดบัตร'}</button>
      </form>
    </Shell>
  )
}

function DeleteCard({ busy, onDelete }: { busy: boolean; onDelete: () => void }) {
  const [sure, setSure] = useState(false)
  if (!sure) return <button className="link" onClick={() => setSure(true)}>ลบบัตรและข้อมูลของฉัน</button>
  return (
    <section className="out">
      <p><b>ลบบัตรนี้ใช่ไหม</b> แสตมป์และสิทธิ์จะหายไปและกู้คืนไม่ได้</p>
      <div className="row">
        <button className="danger" disabled={busy} onClick={onDelete}>ลบบัตร</button>
        <button className="quiet" onClick={() => setSure(false)}>เก็บไว้</button>
      </div>
    </section>
  )
}
