'use client'

import { useCallback, useEffect, useState } from 'react'

type StaffDrawing = {
  id: string
  imageUrl: string
  name: string | null
  message: string | null
  status: 'pending' | 'approved' | 'hidden'
  visibleAt: string | null
  createdAt: string
  hasPhoto: boolean
}
type StaffData = {
  now: string
  mode: 'delay' | 'approve'
  holdSeconds: number
  photoMode: 'delay' | 'approve'
  photoRetentionDays: number
  storage: 'supabase' | 'memory'
  drawings: StaffDrawing[]
}
type Filter = 'waiting' | 'live' | 'hidden'

const KEY_STORE = 'hibi-wall-staff-key'

// Staff page: watch new drawings on a phone, and stop any that should not go on the wall.
export default function StaffPage() {
  const [key, setKey] = useState<string | null>(null)
  const [data, setData] = useState<StaffData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('waiting')
  const [busy, setBusy] = useState<string | null>(null)
  const [clockSkew, setClockSkew] = useState(0)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('key')
    const k = fromUrl || localStorage.getItem(KEY_STORE)
    if (fromUrl) localStorage.setItem(KEY_STORE, fromUrl)
    setKey(k)
  }, [])

  const load = useCallback(async () => {
    if (!key) return
    try {
      const res = await fetch('/api/wall/staff', { headers: { 'x-wall-key': key }, cache: 'no-store' })
      if (res.status === 401) {
        setError('รหัสพนักงานไม่ถูกต้อง')
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      const d: StaffData = await res.json()
      setClockSkew(new Date(d.now).getTime() - Date.now())
      setData(d)
      setError(null)
    } catch {
      setError('โหลดไม่สำเร็จ กำลังลองใหม่…')
    }
  }, [key])

  useEffect(() => {
    if (!key) return
    load()
    const t = setInterval(load, 3000)
    const c = setInterval(() => setTick((n) => n + 1), 1000)
    return () => {
      clearInterval(t)
      clearInterval(c)
    }
  }, [key, load])

  async function act(id: string, action: 'approve' | 'hide' | 'restore') {
    if (!key) return
    setBusy(id)
    try {
      await fetch(`/api/wall/${id}`, {
        method: 'PATCH',
        headers: { 'x-wall-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      await load()
    } finally {
      setBusy(null)
    }
  }

  if (!key) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#f7f1e3] p-6">
        <form
          className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-lg"
          onSubmit={(e) => {
            e.preventDefault()
            const v = String(new FormData(e.currentTarget).get('key') || '').trim()
            if (v) {
              localStorage.setItem(KEY_STORE, v)
              setKey(v)
            }
          }}
        >
          <h1 className="text-xl font-bold text-[#1f3a2b]">หน้าพนักงาน Wish Wall</h1>
          <p className="mt-1 text-sm text-[#1f3a2b]/70">ใส่รหัสพนักงาน (WALL_ADMIN_KEY)</p>
          <input name="key" type="password" className="mt-4 w-full rounded-xl border px-4 py-3" autoFocus />
          <button className="mt-3 w-full rounded-full bg-[#2f6b45] py-3 font-bold text-white">เข้าใช้งาน</button>
        </form>
      </main>
    )
  }

  const now = Date.now() + clockSkew
  void tick
  const all = data?.drawings ?? []
  const isWaiting = (d: StaffDrawing) =>
    d.status === 'pending' || (d.status === 'approved' && d.visibleAt !== null && new Date(d.visibleAt).getTime() > now)
  const groups: Record<Filter, StaffDrawing[]> = {
    waiting: all.filter(isWaiting),
    live: all.filter((d) => d.status === 'approved' && !isWaiting(d)),
    hidden: all.filter((d) => d.status === 'hidden'),
  }
  const list = groups[filter]

  return (
    <main className="min-h-[100dvh] bg-[#f7f1e3] text-[#1f3a2b]">
      <header className="sticky top-0 z-10 border-b border-[#e6d6ad] bg-[#fffaf0]/95 px-4 pb-3 pt-4 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold">🎄 หน้าพนักงาน Wish Wall</h1>
            <button
              onClick={() => {
                localStorage.removeItem(KEY_STORE)
                setKey(null)
              }}
              className="text-xs text-[#1f3a2b]/60 underline"
            >
              ออกจากระบบ
            </button>
          </div>
          {data && (
            <p className="mt-0.5 text-xs text-[#1f3a2b]/70">
              {data.mode === 'approve'
                ? 'โหมดอนุมัติก่อน: ภาพจะขึ้นจอเมื่อกด “ขึ้นจอเลย”'
                : `โหมดหน่วงเวลา: ภาพรอ ${data.holdSeconds} วินาทีก่อนขึ้นจอ กด “ซ่อน” ได้ระหว่างนั้น`}
              {data.photoMode === 'approve' && data.mode !== 'approve' && ' · 📸 ภาพที่มีหน้าคนต้องกดอนุมัติก่อน'}
              {` · ภาพหน้าคนถูกลบอัตโนมัติหลัง ${data.photoRetentionDays} วัน`}
              {data.storage === 'memory' && ' · ⚠️ ยังไม่ได้เชื่อม Supabase (ข้อมูลอยู่ในหน่วยความจำ)'}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {(
              [
                ['waiting', 'รอขึ้นจอ'],
                ['live', 'บนจอ'],
                ['hidden', 'ซ่อนแล้ว'],
              ] as [Filter, string][]
            ).map(([f, label]) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                  filter === f ? 'bg-[#2f6b45] text-white' : 'bg-[#f3ead3]'
                }`}
              >
                {label} {groups[f].length > 0 && <span className="ml-1 rounded-full bg-white/25 px-1.5">{groups[f].length}</span>}
              </button>
            ))}
          </div>
          {error && <p className="mt-2 text-sm text-[#a8342c]">{error}</p>}
        </div>
      </header>

      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 p-4 sm:grid-cols-3">
        {list.length === 0 && (
          <p className="col-span-full py-16 text-center text-sm text-[#1f3a2b]/60">
            {filter === 'waiting' ? 'ไม่มีภาพรอขึ้นจอ' : filter === 'live' ? 'ยังไม่มีภาพบนจอ' : 'ไม่มีภาพที่ซ่อนไว้'}
          </p>
        )}
        {list.map((d) => {
          const secs = d.visibleAt ? Math.max(0, Math.ceil((new Date(d.visibleAt).getTime() - now) / 1000)) : null
          return (
            <div key={d.id} className="overflow-hidden rounded-2xl border border-[#e6d6ad] bg-white shadow-sm">
              <div className="relative bg-[#174a2e] p-3">
                {d.hasPhoto && (
                  <span className="absolute left-2 top-2 rounded-full bg-[#fbbf24] px-2 py-0.5 text-[10px] font-bold text-[#1f3a2b] shadow">
                    📸 หน้าคน · ยินยอมแล้ว
                  </span>
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.imageUrl} alt="" className={`mx-auto aspect-square w-full object-contain ${d.status === 'hidden' ? 'opacity-40' : ''}`} />
              </div>
              <div className="p-2.5">
                <p className="truncate text-sm font-semibold">{d.name || <span className="text-[#1f3a2b]/40">ไม่ระบุชื่อ</span>}</p>
                {d.message && <p className="mt-0.5 line-clamp-3 break-words text-xs text-[#1f3a2b]/85">“{d.message}”</p>}
                <p className="text-[11px] text-[#1f3a2b]/60">
                  {new Date(d.createdAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                  {d.status === 'pending' && ' · รออนุมัติ'}
                  {d.status === 'approved' && secs ? ` · ขึ้นจอใน ${secs} วิ` : ''}
                </p>
                <div className="mt-2 flex gap-1.5">
                  {filter === 'waiting' && (
                    <button
                      disabled={busy === d.id}
                      onClick={() => act(d.id, 'approve')}
                      className="flex-1 rounded-full bg-[#2f6b45] py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      ✓ ขึ้นจอเลย
                    </button>
                  )}
                  {d.status !== 'hidden' ? (
                    <button
                      disabled={busy === d.id}
                      onClick={() => act(d.id, 'hide')}
                      className="flex-1 rounded-full bg-[#c8463d] py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      ✕ ซ่อน
                    </button>
                  ) : (
                    <button
                      disabled={busy === d.id}
                      onClick={() => act(d.id, 'restore')}
                      className="flex-1 rounded-full bg-[#f3ead3] py-2 text-xs font-bold disabled:opacity-50"
                    >
                      ↺ คืนขึ้นจอ
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </main>
  )
}
