'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import makeQrMatrix from '@/lib/wall/qrcode'
import { createWallEngine, type Rect, type WallEngine } from '@/lib/wall/engine'
import { listenWallChannel } from '@/lib/wall/realtime'
import { AUTO_BURST_EVERY_MS, MAX_ON_WALL, ROTATE_CYCLE_MS, ROTATE_EVERY_MS, ROTATE_MIN_MS, SELFIE_SHAPE_ID, TITLE_CYCLE_MS, TITLE_OFF_MS } from '@/lib/wall/shapes'
import { wallSound } from '@/lib/wall/sound'
import { brand } from '@/lib/wall/brand'

type Drawing = {
  id: string
  shape: string
  color: string
  imageUrl: string
  name: string | null
  message: string | null
  visibleAt: string | null
}

const POLL_MS = 2500
const SPOTLIGHT_MS = 4500
/** A drawing stays at least this long once it comes onto the wall before rotation may swap it out. */
const MIN_STAY_MS = 45_000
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
    <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className={className} role="img" aria-label="QR code สำหรับเปิดหน้าวาด">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill={brand.theme.wallDeep} />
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
  // drawings on screen now, in the order they came onto the wall
  const [onWall, setOnWall] = useState<Drawing[]>([])
  const [total, setTotal] = useState(0)
  const [spotlight, setSpotlight] = useState<Drawing | null>(null)
  const [adminKey, setAdminKey] = useState<string | null>(null)
  const [drawUrl, setDrawUrl] = useState('')
  const [layout, setLayout] = useState<LayoutName>('portrait')
  const [loaded, setLoaded] = useState(false)

  // every drawing the wall knows (newest last); older ones rotate back in from here
  const pool = useRef<Drawing[]>([])
  const placedAt = useRef(new Map<string, number>())
  const lastShown = useRef(new Map<string, number>())
  const queue = useRef<Drawing[]>([])
  const lastSeen = useRef<string | null>(null)
  const seenBursts = useRef(new Set<string>())
  const layoutRef = useRef<LayoutName>('portrait')

  const stageRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const badgeRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<WallEngine | null>(null)
  const adminRef = useRef<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const key = params.get('key')
    adminRef.current = key
    setAdminKey(key)
    // Link the QR code opens: NEXT_PUBLIC_WALL_DRAW_URL (e.g. a short domain), or this site's /draw
    const configured = process.env.NEXT_PUBLIC_WALL_DRAW_URL
    setDrawUrl(configured ? (/^https?:\/\//.test(configured) ? configured : `https://${configured}`) : `${window.location.origin}/draw`)
    const forced = params.get('layout')
    const pick = () => {
      const next: LayoutName =
        forced === 'portrait' || forced === 'landscape' ? forced : window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape'
      layoutRef.current = next
      setLayout(next)
    }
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
      // 50-60 drawings share the screen, so they are a little smaller than before
      sizeFor: (id, w, h) => {
        const vmin = Math.min(w, h) / 100
        return h >= w ? 11 * vmin + hash(id, 4) * 3.5 * vmin : 10 * vmin + hash(id, 4) * 3.5 * vmin
      },
      obstacles: () => {
        const list = [titleOnRef.current ? toLocal(headerRef.current, 12) : null, toLocal(cardRef.current, 8), toLocal(badgeRef.current, 6)].filter(
          (r): r is Rect => r !== null
        )
        // keep the painted garland along the top clear
        const w = stage.clientWidth
        const h = stage.clientHeight
        list.push({ left: -50, top: -50, right: w + 50, bottom: h * (h >= w ? 0.09 : 0.1) })
        return list
      },
      onBurst: () => wallSound.burst(),
      // staff mode: a tap hides the drawing; otherwise the engine plays with it
      onItemClick: (id) => {
        if (!adminRef.current) return false
        void hide(id)
        return true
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

  // Keep the engine in step with what is on the wall
  useEffect(() => {
    engineRef.current?.sync(
      onWall.map((d) => ({
        id: d.id,
        image: d.imageUrl,
        caption: d.message,
        name: d.name,
        walk: d.shape === 'lamb' || (d.shape === SELFIE_SHAPE_ID && brand.selfie.frame === 'lamb'),
      })),
    )
  }, [onWall])

  // Trim to the screen's capacity when the orientation changes
  useEffect(() => {
    setOnWall((prev) => (prev.length > MAX_ON_WALL[layout] ? prev.slice(-MAX_ON_WALL[layout]) : prev))
  }, [layout])

  function putOnWall(list: Drawing[], d: Drawing) {
    const now = Date.now()
    placedAt.current.set(d.id, now)
    lastShown.current.set(d.id, now)
    const next = [...list.filter((x) => x.id !== d.id), d]
    return next.length > MAX_ON_WALL[layoutRef.current] ? next.slice(next.length - MAX_ON_WALL[layoutRef.current]) : next
  }

  // Poll for new drawings
  useEffect(() => {
    let stopped = false
    async function poll() {
      try {
        const qs = lastSeen.current ? `?since=${encodeURIComponent(lastSeen.current)}` : ''
        const res = await fetch(`/api/wall${qs}`, { cache: 'no-store' })
        if (res.ok) {
          const data: { drawings: Drawing[]; hiddenIds: string[]; total: number | null; bursts?: { id: string; at: string }[] } = await res.json()
          const isFirstLoad = lastSeen.current === null
          const last = data.drawings.at(-1)
          if (last?.visibleAt) lastSeen.current = last.visibleAt
          else if (isFirstLoad) lastSeen.current = new Date().toISOString()

          const hidden = new Set(data.hiddenIds)
          const known = new Set(pool.current.map((d) => d.id))
          const fresh = data.drawings.filter((d) => !known.has(d.id) && !hidden.has(d.id))
          pool.current = [...pool.current, ...fresh].filter((d) => !hidden.has(d.id))
          queue.current = queue.current.filter((d) => !hidden.has(d.id))

          if (isFirstLoad) {
            setTotal(data.total ?? fresh.length)
            setOnWall(() => {
              let list: Drawing[] = []
              for (const d of fresh.slice(-MAX_ON_WALL[layoutRef.current])) list = putOnWall(list, d)
              return list
            })
            setLoaded(true)
            // bursts asked for before this screen opened are not replayed
            for (const b of data.bursts ?? []) seenBursts.current.add(`${b.id}@${b.at}`)
          } else {
            for (const b of data.bursts ?? []) {
              const key = `${b.id}@${b.at}`
              if (seenBursts.current.has(key) || hidden.has(b.id)) continue
              seenBursts.current.add(key)
              playBurst(b.id)
            }
            if (fresh.length) setTotal((t) => t + fresh.length)
            queue.current.push(...fresh)
            setOnWall((prev) => {
              let list = prev.filter((d) => !hidden.has(d.id))
              for (const d of fresh) list = putOnWall(list, d)
              return list.length === prev.length && list.every((d, i) => d === prev[i]) ? prev : list
            })
          }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Burst requests pushed the moment a guest presses the button (polling is the backup)
  useEffect(
    () =>
      listenWallChannel((event, payload) => {
        if (event !== 'burst' || typeof payload.id !== 'string') return
        const key = `${payload.id}@${String(payload.at)}`
        if (seenBursts.current.has(key)) return
        seenBursts.current.add(key)
        playBurst(payload.id)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  // A guest pressed "burst" on their phone: bring the drawing onto the wall if it is
  // rotated off, then burst it (retrying while it is still growing in)
  function playBurst(id: string) {
    const d = pool.current.find((x) => x.id === id)
    if (!d) return
    setOnWall((prev) => (prev.some((x) => x.id === id) ? prev : putOnWall(prev, d)))
    let tries = 0
    const attempt = () => {
      if (engineRef.current?.burst(id)) return
      if (++tries < 8) setTimeout(attempt, 500)
    }
    attempt()
  }

  // Every 3 minutes, burst one drawing on the wall picked at random (it grows back after).
  // A drawing still growing in is skipped, so it tries the others in random order.
  const onWallRef = useRef<Drawing[]>([])
  onWallRef.current = onWall
  useEffect(() => {
    const t = setInterval(() => {
      if (document.hidden) return
      const ids = onWallRef.current.map((d) => d.id)
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[ids[i], ids[j]] = [ids[j], ids[i]]
      }
      for (const id of ids) if (engineRef.current?.burst(id)) break
    }, AUTO_BURST_EVERY_MS)
    return () => clearInterval(t)
  }, [])

  // Rotation: when there are more drawings than fit, swap the one that has been up
  // longest for the drawing that has been off the wall longest. The more are waiting,
  // the faster it swaps, so everyone's drawing comes round within a few minutes.
  useEffect(() => {
    let last = Date.now()
    const t = setInterval(() => {
      if (queue.current.length) return // let new arrivals have the moment
      const waitingNow = Math.max(1, pool.current.length - MAX_ON_WALL[layoutRef.current])
      const every = Math.min(ROTATE_EVERY_MS, Math.max(ROTATE_MIN_MS, ROTATE_CYCLE_MS / waitingNow))
      if (Date.now() - last < every) return
      last = Date.now()
      setOnWall((prev) => {
        const onIds = new Set(prev.map((d) => d.id))
        const waiting = pool.current.filter((d) => !onIds.has(d.id))
        if (!waiting.length) return prev
        const now = Date.now()
        const out = prev
          .filter((d) => now - (placedAt.current.get(d.id) ?? 0) > MIN_STAY_MS)
          .sort((a, b) => (placedAt.current.get(a.id) ?? 0) - (placedAt.current.get(b.id) ?? 0))[0]
        if (!out && prev.length >= MAX_ON_WALL[layoutRef.current]) return prev
        const incoming = waiting.sort((a, b) => (lastShown.current.get(a.id) ?? 0) - (lastShown.current.get(b.id) ?? 0))[0]
        const base = out && prev.length >= MAX_ON_WALL[layoutRef.current] ? prev.filter((d) => d.id !== out.id) : prev
        return putOnWall(base, incoming)
      })
    }, 500)
    return () => clearInterval(t)
  }, [])

  // Show each new arrival big in the middle, one at a time, then drop it into the wall with confetti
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
      if (next) {
        setSpotlight(next)
        wallSound.arrive()
      }
    }, 300)
    return () => clearInterval(t)
  }, [spotlight])

  async function hide(id: string) {
    const key = adminRef.current
    if (!key) return
    if (!window.confirm('ซ่อนภาพนี้จากผนัง?')) return
    const res = await fetch(`/api/wall/${id}`, { method: 'DELETE', headers: { 'x-wall-key': key } })
    if (res.ok) {
      pool.current = pool.current.filter((d) => d.id !== id)
      setOnWall((prev) => prev.filter((d) => d.id !== id))
      setTotal((t) => Math.max(0, t - 1))
    } else window.alert('ซ่อนไม่สำเร็จ: ตรวจสอบรหัสผู้ดูแล')
  }

  // The pointer hides when idle (a TV screen), and shows again when the mouse moves,
  // so pointing at a drawing can show its name
  const [mouseActive, setMouseActive] = useState(false)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function wakeMouse() {
    if (!mouseActive) setMouseActive(true)
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setMouseActive(false), 3000)
  }

  // Full screen: the button (shows when the mouse moves), double-click, or the F key.
  // Browsers only allow it after a click or key press, so it cannot start by itself.
  const [isFull, setIsFull] = useState(false)
  const toggleFullscreen = useCallback(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => undefined)
      else doc.webkitExitFullscreen?.()
    } else if (el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined)
    } else {
      el.webkitRequestFullscreen?.()
    }
  }, [])
  useEffect(() => {
    const onChange = () =>
      setIsFull(Boolean(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement))
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFullscreen()
    }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
    }
  }, [toggleFullscreen])

  // The title sits in the middle of the screen. Every TITLE_CYCLE_MS it fades out for
  // TITLE_OFF_MS, so the drawings can float through the middle, then fades back in.
  // While it is hidden it stops being an obstacle for the drawings.
  const [titleOn, setTitleOn] = useState(true)
  const titleOnRef = useRef(true)
  titleOnRef.current = titleOn
  useEffect(() => {
    let back: ReturnType<typeof setTimeout> | undefined
    const t = setInterval(() => {
      setTitleOn(false)
      back = setTimeout(() => setTitleOn(true), TITLE_OFF_MS)
    }, TITLE_CYCLE_MS)
    return () => {
      clearInterval(t)
      clearTimeout(back)
    }
  }, [])

  // Christmas music and sound effects. Browsers only play sound after a click or key press,
  // so the first click or key anywhere on the wall starts it (the button turns it off and on).
  const [soundOn, setSoundOn] = useState(true)
  const [soundReady, setSoundReady] = useState(false)
  const soundOnRef = useRef(true)
  useEffect(() => {
    const saved = localStorage.getItem('wall-sound')
    if (saved === 'off') {
      setSoundOn(false)
      soundOnRef.current = false
    }
    const start = () => {
      if (!wallSound.unlock()) return
      setSoundReady(true)
      wallSound.setMusic(soundOnRef.current)
      wallSound.setSfx(soundOnRef.current)
    }
    window.addEventListener('pointerdown', start)
    window.addEventListener('keydown', start)
    // where the browser allows sound without a click (e.g. Chrome kiosk with
    // --autoplay-policy=no-user-gesture-required), start right away
    wallSound.unlock()
    const tryAuto = setTimeout(() => {
      if (wallSound.ready) start()
    }, 400)
    return () => {
      clearTimeout(tryAuto)
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
      wallSound.setMusic(false)
    }
  }, [])
  const toggleSound = () => {
    const on = !soundOn
    setSoundOn(on)
    soundOnRef.current = on
    localStorage.setItem('wall-sound', on ? 'on' : 'off')
    if (wallSound.unlock()) setSoundReady(true)
    wallSound.setMusic(on)
    wallSound.setSfx(on)
  }

  // Keep the screen awake while the wall is open (where the browser supports it)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => undefined)
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      document.removeEventListener('visibilitychange', request)
      lock?.release().catch(() => undefined)
    }
  }, [])

  const portrait = layout === 'portrait'

  return (
    <main
      className="wall relative h-[100dvh] w-screen overflow-hidden text-w-on-primary"
      style={{ cursor: adminKey || mouseActive ? 'default' : 'none' }}
      onMouseMove={wakeMouse}
      onDoubleClick={adminKey ? undefined : toggleFullscreen}
    >
      <style>{`
        .wall {
          background: ${brand.theme.wallBg} url('${!portrait && brand.images.wallLandscape ? brand.images.wallLandscape : brand.images.wall}') center ${portrait ? 'top' : brand.images.wallLandscape ? 'center' : '12%'} / cover no-repeat;
        }
        .wall-gold {
          background: linear-gradient(180deg, ${brand.theme.titleFrom} 0%, ${brand.theme.titleMid} 45%, ${brand.theme.titleTo} 100%);
          -webkit-background-clip: text; background-clip: text; color: transparent;
          filter: drop-shadow(0 .4vmin .8vmin rgba(0,0,0,.45));
        }
        @keyframes arrive {
          0%   { opacity: 0; transform: translate(-50%, -50%) scale(.2) rotate(-20deg); }
          60%  { opacity: 1; transform: translate(-50%, -50%) scale(1.08) rotate(4deg); }
          80%  { transform: translate(-50%, -50%) scale(1) rotate(0); }
          100% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(0); }
        }
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes halo { from { transform: rotate(0) } to { transform: rotate(360deg) } }
        @keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-.6vmin) } }
        .spot { animation: arrive 1s cubic-bezier(.2,.9,.3,1.2) forwards; }
        .halo { animation: halo 14s linear infinite; }
        .bob { animation: bob 3.2s ease-in-out infinite; }
      `}</style>

      {/* soft vignette so the drawings stand out on the painted background */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgb(var(--w-wall-deep)/.45)_100%)]" />

      {/* animation stage: the engine draws twinkles, drawings, snow, wind and confetti here */}
      <div ref={stageRef} className="absolute inset-0" />

      {/* title */}
      <header
        ref={headerRef}
        className={`pointer-events-none absolute left-1/2 z-[3] -translate-x-1/2 text-center transition-opacity ease-in-out ${
          portrait ? 'top-[14vh]' : 'top-[19vh]'
        } ${
          spotlight ? 'opacity-0 duration-500' : titleOn ? 'opacity-100 duration-[2500ms]' : 'opacity-0 duration-[2500ms]'
        }`}
      >
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brand.logo.src}
            alt={brand.name}
            className={`mb-[.7vmin] inline-block h-[6vmin] w-auto rounded-[1.4vmin] bg-w-on-primary/90 px-[1.4vmin] py-[.6vmin] shadow-lg`}
          />
        ) : (
          <p className="font-[family-name:var(--font-wall-display)] text-[1.4vmin] font-semibold uppercase tracking-[0.5em] text-w-gold">
            {brand.kicker}
          </p>
        )}
        <h1
          className={`wall-gold whitespace-nowrap font-[family-name:var(--font-wall-display)] font-bold leading-[1.05] ${
            brand.titleItalic ? 'italic' : ''
          } ${portrait ? 'text-[4.7vmin]' : 'text-[3.5vmin]'}`}
        >
          {brand.title.join(' ')}
        </h1>
        <p className="mt-[.3vmin] text-[1.5vmin] font-medium text-w-on-primary/90 drop-shadow">ผนังคำอวยพรของทุกคน 🎄</p>
      </header>

      {/* empty state */}
      {loaded && onWall.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[3] flex -translate-y-1/2 justify-center">
          <p className="rounded-full bg-w-wall-bg/60 px-[5vmin] py-[1.6vmin] text-center text-[3vmin] text-w-on-primary backdrop-blur-sm">
            สแกน QR แล้วเป็นคนแรกที่วาดบนผนังนี้ ✨
          </p>
        </div>
      )}

      {/* new arrival spotlight */}
      {spotlight && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-w-wall-deep/55 backdrop-blur-[2px]" style={{ animation: 'fadeIn .4s' }}>
          <div key={spotlight.id} className="spot absolute left-1/2 top-1/2 flex flex-col items-center">
            <p className="mb-[2.5vmin] rounded-full border border-w-gold/60 bg-w-wall-bg/80 px-[3.5vmin] py-[1vmin] text-[3vmin] font-semibold text-w-gold">
              ✨ คำอวยพรใหม่มาแล้ว ✨
            </p>
            <div className="relative">
              <div className="halo absolute inset-[-8vmin] rounded-full bg-[conic-gradient(from_0deg,transparent,rgb(var(--w-gold)/.35),transparent_30%,rgb(var(--w-gold)/.3),transparent_60%,rgb(var(--w-gold)/.35),transparent)] blur-[1vmin]" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={spotlight.imageUrl} alt="" className="relative w-[58vmin] drop-shadow-[0_2vmin_3vmin_rgba(0,0,0,.5)]" />
            </div>
            {(spotlight.message || spotlight.name) && (
              <div className="relative mt-[3.5vmin] max-w-[84vw] rounded-[2.4vmin] border-[.35vmin] border-w-gold bg-w-on-primary px-[4.5vmin] py-[1.6vmin] text-center text-w-canvas shadow-xl">
                <span className="absolute -top-[1.6vmin] left-1/2 h-[3vmin] w-[3vmin] -translate-x-1/2 rotate-45 border-l-[.35vmin] border-t-[.35vmin] border-w-gold bg-w-on-primary" />
                {spotlight.message && <p className="relative text-[5vmin] font-bold leading-snug">“{spotlight.message}”</p>}
                {spotlight.name && (
                  <p className={`relative font-semibold ${spotlight.message ? 'mt-[.6vmin] text-[3vmin] text-w-gold-text' : 'text-[4.6vmin]'}`}>
                    จาก {spotlight.name}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* counter */}
      <div
        ref={badgeRef}
        className={`absolute z-10 flex items-center gap-[1.4vmin] rounded-full border-[.3vmin] border-w-gold/70 bg-w-wall-bg/85 px-[2.6vmin] py-[1.2vmin] shadow-xl backdrop-blur ${
          portrait ? 'bottom-[3.2vh] left-[3.5vw]' : 'bottom-[3.5vh] left-[2vw]'
        }`}
      >
        <span className="text-[3.6vmin]">🎄</span>
        <div className="leading-none">
          <p className="font-[family-name:var(--font-wall-display)] text-[4.6vmin] font-bold text-w-gold">{total.toLocaleString()}</p>
          <p className="mt-[.5vmin] text-[1.9vmin] text-w-on-primary/85">คำอวยพรบนผนัง</p>
        </div>
      </div>

      {/* how to join */}
      <aside
        ref={cardRef}
        className={`bob absolute z-10 w-max max-w-[60vw] rounded-[3vmin] border-[.45vmin] border-w-gold2 bg-w-on-primary p-[2vmin] text-w-canvas shadow-[0_2vmin_4vmin_rgba(0,0,0,.45)] ${
          portrait ? 'bottom-[2.6vh] right-[3.5vw]' : 'bottom-[3vh] right-[2vw]'
        }`}
      >
        {brand.mascot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.mascot.wave} alt="" className="absolute -left-[9vmin] -top-[11vmin] w-[15vmin] -rotate-6 drop-shadow-lg" />
        ) : (
          <span className="absolute -left-[2.4vmin] -top-[3vmin] -rotate-12 text-[5.5vmin] drop-shadow">🎀</span>
        )}
        <div className="flex items-center gap-[2.2vmin]">
          {drawUrl && <QrCode text={drawUrl} className="h-[19vmin] w-[19vmin] shrink-0 rounded-[1.2vmin]" />}
          <div className="max-w-[26vmin] pr-[1vmin]">
            <p className={`font-[family-name:var(--font-wall-display)] text-[2vmin] font-semibold ${brand.titleItalic ? 'italic' : ''} text-w-gold-text`}>Scan &amp; draw</p>
            <p className="text-[3.8vmin] font-bold leading-[1.15]">สแกนแล้ว<br />วาดเลย!</p>
            <p className="mt-[.8vmin] text-[1.9vmin] leading-snug text-w-canvas/80">วาดรูป เขียนคำอวยพร แล้วส่งขึ้นจอนี้</p>
          </div>
        </div>
      </aside>

      <button
        onClick={toggleFullscreen}
        className={`absolute left-3 top-3 z-30 rounded-full bg-black/45 px-4 py-2 text-sm text-white/85 backdrop-blur transition-opacity duration-300 ${
          mouseActive || adminKey ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {isFull ? '✕ ออกจากเต็มจอ' : '⛶ เต็มจอ'} <span className="text-white/50">(F)</span>
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation()
          toggleSound()
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={`absolute left-3 top-14 z-30 rounded-full bg-black/45 px-4 py-2 text-sm text-white/85 backdrop-blur transition-opacity duration-300 ${
          mouseActive || adminKey || (soundOn && !soundReady) ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {!soundOn ? '🔇 เปิดเพลง' : soundReady ? '🔊 ปิดเพลง' : '🎵 คลิกที่จอเพื่อเปิดเพลง'}
      </button>

      {adminKey && (
        <div className="absolute right-3 top-3 z-30 flex gap-2 text-xs">
          <span className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            โหมดผู้ดูแล: คลิกภาพเพื่อซ่อน · บนจอ {onWall.length} / ทั้งหมด {pool.current.length}
          </span>
          <button onClick={() => engineRef.current?.gust()} className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            ทดสอบลม
          </button>
          <button onClick={() => engineRef.current?.shootingStar()} className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            ทดสอบดาวตก
          </button>
          <a href={`/wall/staff?key=${encodeURIComponent(adminKey)}`} target="_blank" className="rounded-full bg-black/40 px-3 py-1.5 text-white/70">
            หน้าพนักงาน ↗
          </a>
        </div>
      )}
    </main>
  )
}
