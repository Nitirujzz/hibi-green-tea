'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import makeQrMatrix from '@/lib/wall/qrcode'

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

// Grid for each screen orientation. The wall is designed for a portrait (vertical)
// screen, and still works on a landscape one.
const LAYOUTS = {
  portrait: { cols: 5, rows: 7, left: 4, width: 92, top: 17, height: 62, size: 14, sizeRange: 4 },
  landscape: { cols: 10, rows: 5, left: 5, width: 90, top: 22, height: 72, size: 12, sizeRange: 5 },
}
type LayoutName = keyof typeof LAYOUTS

// QR code as an SVG with a 2-module white margin
function QrCode({ text, className }: { text: string; className?: string }) {
  const { size, d } = useMemo(() => {
    const m = makeQrMatrix(text)
    let path = ''
    m.forEach((row, r) =>
      row.forEach((on, c) => {
        if (on) path += `M${c + 2} ${r + 2}h1v1h-1z`
      })
    )
    return { size: m.length + 4, d: path }
  }, [text])
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label="QR code สำหรับเปิดหน้าวาด"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#0f3d24" />
    </svg>
  )
}

// Stable pseudo-random number from a string, 0..1
function hash(str: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10000) / 10000
}

// Slot positions spread across the screen. Slots are visited with a golden-ratio
// stride, so even a half-full wall is spread out evenly instead of clumping.
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}
function slotOrder(name: LayoutName) {
  const { cols, rows } = LAYOUTS[name]
  const free = Array.from({ length: cols * rows }, (_, i) => i).filter(
    // landscape: keep the bottom-right corner free for the QR card
    (i) => name !== 'landscape' || !(Math.floor(i / cols) === rows - 1 && i % cols >= cols - 2)
  )
  const n = free.length
  let stride = Math.round(n * 0.618)
  while (gcd(stride, n) !== 1) stride++
  return Array.from({ length: n }, (_, i) => free[(i * stride + Math.floor(n / 2)) % n])
}
const SLOT_ORDERS = { portrait: slotOrder('portrait'), landscape: slotOrder('landscape') }
const SLOTS = Math.max(SLOT_ORDERS.portrait.length, SLOT_ORDERS.landscape.length)

export default function WallPage() {
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [spotlight, setSpotlight] = useState<Drawing | null>(null)
  const [adminKey, setAdminKey] = useState<string | null>(null)
  const [drawUrl, setDrawUrl] = useState('')
  const [layout, setLayout] = useState<LayoutName>('portrait')
  const queue = useRef<Drawing[]>([])
  const lastSeen = useRef<string | null>(null)
  const knownIds = useRef(new Set<string>())

  useEffect(() => {
    setAdminKey(new URLSearchParams(window.location.search).get('key'))
    // Link the QR code opens: NEXT_PUBLIC_WALL_DRAW_URL (e.g. a short domain), or this site's /draw
    const configured = process.env.NEXT_PUBLIC_WALL_DRAW_URL
    setDrawUrl(
      configured
        ? /^https?:\/\//.test(configured)
          ? configured
          : `https://${configured}`
        : `${window.location.origin}/draw`
    )
    const forced = new URLSearchParams(window.location.search).get('layout')
    const pick = () =>
      setLayout(
        forced === 'portrait' || forced === 'landscape'
          ? forced
          : window.innerHeight >= window.innerWidth
            ? 'portrait'
            : 'landscape'
      )
    pick()
    window.addEventListener('resize', pick)
    return () => window.removeEventListener('resize', pick)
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

  const placed = useMemo(() => {
    const L = LAYOUTS[layout]
    const order = SLOT_ORDERS[layout]
    return drawings.slice(-order.length).map((d, i) => {
      const slot = order[i % order.length]
      const col = slot % L.cols
      const row = Math.floor(slot / L.cols)
      return {
        d,
        left: L.left + ((col + 0.2 + hash(d.id, 1) * 0.6) / L.cols) * L.width,
        top: L.top + ((row + 0.2 + hash(d.id, 2) * 0.6) / L.rows) * L.height,
        rotate: (hash(d.id, 3) - 0.5) * 30,
        size: L.size + hash(d.id, 4) * L.sizeRange, // vmin
        duration: 5 + hash(d.id, 5) * 5,
        delay: -hash(d.id, 6) * 8,
      }
    })
  }, [drawings, layout])
  const portrait = layout === 'portrait'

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
          50%  { transform: translate(-50%, -50%) rotate(calc(var(--r) * -1)) translateY(-1.5vmin); }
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
      <header
        className={`absolute z-10 ${
          portrait ? 'inset-x-0 top-[3vh] text-center' : 'left-[3vw] top-[2.5vh]'
        }`}
      >
        <p className="text-[1.8vmin] uppercase tracking-[0.4em] text-[#4ade80]">Hibi Green Tea</p>
        <h1 className={`font-serif italic leading-none ${portrait ? 'text-[11vmin]' : 'text-[7vmin]'}`}>
          Merry Christmas
        </h1>
        <p className="mt-[1vmin] text-[2.4vmin] text-[#fef7cd]/80">Wish Wall · ผนังความสุขของทุกคน</p>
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
              width: `${size}vmin`,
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
          <p className="px-[6vmin] text-center text-[3.5vmin] text-[#fef7cd]/70">สแกน QR เพื่อเป็นคนแรกที่วาดบนผนังนี้ ✨</p>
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
              className="w-[60vmin] drop-shadow-[0_20px_30px_rgba(0,0,0,.45)]"
            />
            {spotlight.name && (
              <p className="mt-[3vmin] max-w-[80vw] rounded-full bg-[#0f3d24]/80 px-[4vmin] py-[1.5vmin] text-center text-[4.5vmin] font-semibold">
                {spotlight.name}
              </p>
            )}
          </div>
        </div>
      )}

      {/* how to join */}
      <aside
        className={`absolute z-10 flex w-max max-w-[94vw] items-center gap-[2.6vmin] rounded-[2.6vmin] bg-[#fef7cd] py-[2vmin] pl-[2vmin] pr-[3.4vmin] text-[#0f3d24] shadow-xl ${
          portrait ? 'bottom-[3vh] left-1/2 -translate-x-1/2' : 'bottom-[3vh] right-[2vw]'
        }`}
      >
        {drawUrl && <QrCode text={drawUrl} className="h-[21vmin] w-[21vmin] shrink-0 rounded-[1.2vmin]" />}
        <div className="max-w-[54vmin]">
          <p className="text-[3.6vmin] font-bold leading-tight">สแกนแล้ววาดเลย!</p>
          <p className="text-[2.1vmin]">วาดเองหรือแต่งลายบนรูปทรง แล้วภาพจะลอยขึ้นผนังนี้</p>
          <p className="mt-[.8vmin] text-[2.2vmin] font-semibold text-[#16a34a]">📱 เปิดกล้องมือถือแล้วสแกนได้เลย</p>
          <p className="mt-[.4vmin] font-mono text-[1.6vmin] text-[#0f3d24]/60">
            {drawUrl.replace(/^https?:\/\//, '')}
          </p>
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
