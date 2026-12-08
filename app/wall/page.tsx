'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import makeQrMatrix from '@/lib/wall/qrcode'
import { createWallEngine, type Rect, type WallEngine } from '@/lib/wall/engine'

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
// How many drawings are on the wall at once, per screen orientation
const MAX_ON_WALL = { portrait: 35, landscape: 48 }
type LayoutName = keyof typeof MAX_ON_WALL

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

export default function WallPage() {
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [spotlight, setSpotlight] = useState<Drawing | null>(null)
  const [adminKey, setAdminKey] = useState<string | null>(null)
  const [drawUrl, setDrawUrl] = useState('')
  const [layout, setLayout] = useState<LayoutName>('portrait')
  const queue = useRef<Drawing[]>([])
  const lastSeen = useRef<string | null>(null)
  const knownIds = useRef(new Set<string>())

  const stageRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const engineRef = useRef<WallEngine | null>(null)
  const adminRef = useRef<string | null>(null)

  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get('key')
    adminRef.current = key
    setAdminKey(key)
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

  // Start the animation engine (floating drawings, snow, wind, shooting stars)
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const toLocal = (el: HTMLElement | null, pad: number): Rect | null => {
      if (!el) return null
      const s = stage.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      return { left: r.left - s.left - pad, top: r.top - s.top - pad, right: r.right - s.left + pad, bottom: r.bottom - s.top + pad }
    }
    const engine = createWallEngine(stage, {
      sizeFor: (id, w, h) => {
        const vmin = Math.min(w, h) / 100
        const portrait = h >= w
        return (portrait ? 14 : 12) * vmin + hash(id, 4) * (portrait ? 4 : 5) * vmin
      },
      obstacles: () =>
        [toLocal(headerRef.current, 14), toLocal(cardRef.current, 8)].filter((r): r is Rect => r !== null),
      onItemClick: (id) => {
        if (adminRef.current) void hide(id)
      },
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    engineRef.current = engine
    return () => {
      engine.destroy()
      engineRef.current = null
    }
    // hide() only reads refs and stable setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the engine's drawings in step with the newest ones
  useEffect(() => {
    engineRef.current?.sync(drawings.slice(-MAX_ON_WALL[layout]))
  }, [drawings, layout])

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
            [...prev, ...fresh].filter((d) => !hidden.has(d.id)).slice(-MAX_ON_WALL.landscape)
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

  // Show each new arrival big in the middle, one at a time, then drop it into the
  // wall with confetti
  useEffect(() => {
    if (spotlight) {
      const t = setTimeout(() => {
        engineRef.current?.celebrate(spotlight.id)
        setSpotlight(null)
      }, SPOTLIGHT_MS)
      return () => clearTimeout(t)
    }
    const t = setInterval(() => {
      const next = queue.current.shift()
      if (next) setSpotlight(next)
    }, 300)
    return () => clearInterval(t)
  }, [spotlight])

  async function hide(id: string) {
    const key = adminRef.current
    if (!key) return
    if (!window.confirm('ซ่อนภาพนี้จากผนัง?')) return
    const res = await fetch(`/api/wall/${id}`, {
      method: 'DELETE',
      headers: { 'x-wall-key': key },
    })
    if (res.ok) setDrawings((prev) => prev.filter((d) => d.id !== id))
    else window.alert('ซ่อนไม่สำเร็จ: ตรวจสอบรหัสผู้ดูแล')
  }

  const portrait = layout === 'portrait'

  return (
    <main
      className="wall relative h-screen w-screen overflow-hidden text-[#fef7cd]"
      style={{ cursor: adminKey ? 'pointer' : 'none' }}
    >
      <style>{`
        .wall {
          background:
            radial-gradient(ellipse at 20% 10%, rgba(74,222,128,.18), transparent 55%),
            radial-gradient(ellipse at 85% 90%, rgba(251,191,36,.12), transparent 50%),
            #0f3d24;
        }
        @keyframes arrive {
          0%   { opacity: 0; transform: translate(-50%, -50%) scale(.2) rotate(-20deg); }
          60%  { opacity: 1; transform: translate(-50%, -50%) scale(1.08) rotate(4deg); }
          80%  { transform: translate(-50%, -50%) scale(1) rotate(0); }
          100% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(0); }
        }
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        .spot { animation: arrive 1s cubic-bezier(.2,.9,.3,1.2) forwards; }
      `}</style>

      {/* animation stage: the engine draws twinkles, drawings, snow, wind and confetti here */}
      <div ref={stageRef} className="absolute inset-0" />

      {/* title */}
      <header
        ref={headerRef}
        className={`pointer-events-none absolute z-[3] ${
          portrait ? 'left-1/2 top-[3vh] -translate-x-1/2 text-center' : 'left-[3vw] top-[2.5vh]'
        }`}
      >
        <p className="text-[1.8vmin] uppercase tracking-[0.4em] text-[#4ade80]">Hibi Green Tea</p>
        <h1 className={`whitespace-nowrap font-serif italic leading-none ${portrait ? 'text-[11vmin]' : 'text-[7vmin]'}`}>
          Merry Christmas
        </h1>
        <p className="mt-[1vmin] text-[2.4vmin] text-[#fef7cd]/80">Wish Wall · ผนังความสุขของทุกคน</p>
      </header>

      {/* empty state */}
      {drawings.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[3] flex items-center justify-center">
          <p className="px-[6vmin] text-center text-[3.5vmin] text-[#fef7cd]/70">
            สแกน QR เพื่อเป็นคนแรกที่วาดบนผนังนี้ ✨
          </p>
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
        ref={cardRef}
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
        <div className="absolute right-3 top-3 z-30 flex gap-2 text-xs">
          <span className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            โหมดผู้ดูแล: คลิกภาพเพื่อซ่อน · {drawings.length} ภาพ
          </span>
          <button onClick={() => engineRef.current?.gust()} className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            ทดสอบลม
          </button>
          <button onClick={() => engineRef.current?.shootingStar()} className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            ทดสอบดาวตก
          </button>
        </div>
      )}
    </main>
  )
}
