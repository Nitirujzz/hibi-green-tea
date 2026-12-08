'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

type Drawing = {
  id: string
  shape: string
  color: string
  image: string
  name: string | null
  createdAt: string
}

const POLL_MS = 2500
const SPOTLIGHT_MS = 4500
const COLS = 10
const ROWS = 5

// Stable pseudo-random number from a string, 0..1
function hash(str: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10000) / 10000
}

// Slot positions spread across the screen (skipping the corner with the QR card),
// shuffled so the wall fills evenly
const SLOT_ORDER = Array.from({ length: COLS * ROWS }, (_, i) => i)
  .filter((i) => !(Math.floor(i / COLS) === ROWS - 1 && i % COLS >= COLS - 2))
  .sort((a, b) => hash(`slot${a}`) - hash(`slot${b}`))
const SLOTS = SLOT_ORDER.length

export default function WallPage() {
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [spotlight, setSpotlight] = useState<Drawing | null>(null)
  const [adminKey, setAdminKey] = useState<string | null>(null)
  const [drawUrl, setDrawUrl] = useState('')
  const queue = useRef<Drawing[]>([])
  const lastSeen = useRef<string | null>(null)
  const knownIds = useRef(new Set<string>())

  useEffect(() => {
    setAdminKey(new URLSearchParams(window.location.search).get('key'))
    setDrawUrl(
      process.env.NEXT_PUBLIC_WALL_DRAW_URL ||
        `${window.location.host}/draw`
    )
  }, [])

  // Poll for new drawings
  useEffect(() => {
    let stopped = false
    async function poll() {
      try {
        const qs = lastSeen.current ? `?since=${encodeURIComponent(lastSeen.current)}` : ''
        const res = await fetch(`/api/wall${qs}`, { cache: 'no-store' })
        if (res.ok) {
          const data: { drawings: Drawing[]; hiddenIds: string[] } = await res.json()
          const isFirstLoad = lastSeen.current === null
          if (data.drawings.length) {
            lastSeen.current = data.drawings[data.drawings.length - 1].createdAt
          } else if (isFirstLoad) {
            lastSeen.current = new Date(0).toISOString()
          }
          const hidden = new Set(data.hiddenIds)
          const fresh = data.drawings.filter((d) => !knownIds.current.has(d.id))
          fresh.forEach((d) => knownIds.current.add(d.id))
          if (!isFirstLoad) queue.current.push(...fresh)
          queue.current = queue.current.filter((d) => !hidden.has(d.id))
          setDrawings((prev) =>
            [...prev, ...fresh].filter((d) => !hidden.has(d.id)).slice(-SLOTS)
          )
        }
      } catch {
        // network blip: try again next tick
      }
      if (!stopped) setTimeout(poll, POLL_MS)
    }
    poll()
    return () => {
      stopped = true
    }
  }, [])

  // Show each new arrival big in the middle, one at a time
  useEffect(() => {
    if (spotlight) {
      const t = setTimeout(() => setSpotlight(null), SPOTLIGHT_MS)
      return () => clearTimeout(t)
    }
    const t = setInterval(() => {
      const next = queue.current.shift()
      if (next) setSpotlight(next)
    }, 300)
    return () => clearInterval(t)
  }, [spotlight])

  const placed = useMemo(
    () =>
      drawings.map((d, i) => {
        const slot = SLOT_ORDER[i % SLOTS]
        const col = slot % COLS
        const row = Math.floor(slot / COLS)
        return {
          d,
          left: 5 + ((col + 0.2 + hash(d.id, 1) * 0.6) / COLS) * 90,
          top: 22 + ((row + 0.2 + hash(d.id, 2) * 0.6) / ROWS) * 72,
          rotate: (hash(d.id, 3) - 0.5) * 30,
          size: 7 + hash(d.id, 4) * 3, // vw
          duration: 5 + hash(d.id, 5) * 5,
          delay: -hash(d.id, 6) * 8,
        }
      }),
    [drawings]
  )

  async function hide(id: string) {
    if (!adminKey) return
    if (!confirm('ซ่อนภาพนี้จากผนัง?')) return
    const res = await fetch(`/api/wall/${id}`, {
      method: 'DELETE',
      headers: { 'x-wall-key': adminKey },
    })
    if (res.ok) setDrawings((prev) => prev.filter((d) => d.id !== id))
    else alert('ซ่อนไม่สำเร็จ: ตรวจสอบรหัสผู้ดูแล')
  }

  return (
    <main className="wall relative h-screen w-screen overflow-hidden text-[#fef7cd]">
      <style>{`
        .wall {
          background:
            radial-gradient(ellipse at 20% 10%, rgba(74,222,128,.18), transparent 55%),
            radial-gradient(ellipse at 85% 90%, rgba(251,191,36,.12), transparent 50%),
            #0f3d24;
          cursor: ${adminKey ? 'pointer' : 'none'};
        }
        @keyframes drift {
          0%   { transform: translate(-50%, -50%) rotate(var(--r)) translateY(0); }
          50%  { transform: translate(-50%, -50%) rotate(calc(var(--r) * -1)) translateY(-1.2vw); }
          100% { transform: translate(-50%, -50%) rotate(var(--r)) translateY(0); }
        }
        @keyframes arrive {
          0%   { opacity: 0; transform: translate(-50%, -50%) scale(.2) rotate(-20deg); }
          60%  { opacity: 1; transform: translate(-50%, -50%) scale(1.08) rotate(4deg); }
          80%  { transform: translate(-50%, -50%) scale(1) rotate(0); }
          100% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(0); }
        }
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes snow { from { transform: translateY(-10vh) } to { transform: translateY(110vh) } }
        .item { animation: drift var(--dur) ease-in-out var(--delay) infinite, fadeIn 1.2s ease-out; }
        .spot { animation: arrive 1s cubic-bezier(.2,.9,.3,1.2) forwards; }
        .flake { animation: snow linear infinite; }
      `}</style>

      {/* falling snow */}
      {Array.from({ length: 28 }).map((_, i) => (
        <span
          key={i}
          className="flake pointer-events-none absolute rounded-full bg-white/40"
          style={{
            left: `${hash(`f${i}`) * 100}%`,
            width: 4 + hash(`f${i}`, 1) * 6,
            height: 4 + hash(`f${i}`, 1) * 6,
            animationDuration: `${12 + hash(`f${i}`, 2) * 14}s`,
            animationDelay: `${-hash(`f${i}`, 3) * 20}s`,
          }}
        />
      ))}

      {/* title */}
      <header className="absolute left-[3vw] top-[2.5vh] z-10">
        <p className="text-[1vw] uppercase tracking-[0.4em] text-[#4ade80]">Hibi Green Tea</p>
        <h1 className="font-serif text-[4vw] italic leading-none">Merry Christmas</h1>
        <p className="mt-1 text-[1.3vw] text-[#fef7cd]/80">Wish Wall · ผนังความสุขของทุกคน</p>
      </header>

      {/* drawings */}
      {placed.map(({ d, left, top, rotate, size, duration, delay }) => (
        <button
          key={d.id}
          onClick={() => hide(d.id)}
          className="item absolute"
          style={
            {
              left: `${left}%`,
              top: `${top}%`,
              width: `${size}vw`,
              '--r': `${rotate}deg`,
              '--dur': `${duration}s`,
              '--delay': `${delay}s`,
              cursor: adminKey ? 'pointer' : 'none',
            } as React.CSSProperties
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d.image} alt="" className="w-full drop-shadow-[0_6px_10px_rgba(0,0,0,.35)]" />
        </button>
      ))}

      {/* empty state */}
      {drawings.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="text-[2vw] text-[#fef7cd]/70">สแกน QR เพื่อเป็นคนแรกที่วาดบนผนังนี้ ✨</p>
        </div>
      )}

      {/* new arrival spotlight */}
      {spotlight && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-black/35" style={{ animation: 'fadeIn .4s' }}>
          <div key={spotlight.id} className="spot absolute left-1/2 top-1/2 flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={spotlight.image}
              alt=""
              className="w-[30vw] max-w-[60vh] drop-shadow-[0_20px_30px_rgba(0,0,0,.45)]"
            />
            {spotlight.name && (
              <p className="mt-[2vh] rounded-full bg-[#0f3d24]/80 px-[2vw] py-[1vh] text-[2.2vw] font-semibold">
                {spotlight.name}
              </p>
            )}
          </div>
        </div>
      )}

      {/* how to join */}
      <aside className="absolute bottom-[3vh] right-[2vw] z-10 flex items-center gap-[1vw] rounded-[1.2vw] bg-[#fef7cd] px-[1.4vw] py-[1vw] text-[#0f3d24] shadow-xl">
        {process.env.NEXT_PUBLIC_WALL_QR_IMAGE && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={process.env.NEXT_PUBLIC_WALL_QR_IMAGE} alt="QR" className="h-[9vw] w-[9vw]" />
        )}
        <div>
          <p className="text-[1.4vw] font-bold">สแกนแล้ววาดเลย!</p>
          <p className="text-[1vw]">ภาพของคุณจะลอยขึ้นผนังนี้</p>
          <p className="mt-[.4vw] font-mono text-[1vw] text-[#16a34a]">{drawUrl}</p>
        </div>
      </aside>

      {adminKey && (
        <p className="absolute bottom-2 left-3 z-10 text-xs text-white/50">
          โหมดผู้ดูแล: คลิกภาพเพื่อซ่อน · {drawings.length} ภาพ
        </p>
      )}
    </main>
  )
}
