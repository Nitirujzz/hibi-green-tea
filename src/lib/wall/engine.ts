// Wish Wall animation engine.
// Framework-free: the wall page hands it a root element and the list of drawings,
// and it runs everything that moves:
// - drawings float, bounce off the screen edges, the title, the QR card and each other,
//   squish like jelly when they hit something, and now and then one hops for joy
// - snowflakes fall and sway; gusts of wind blow through with visible swirls
// - stars twinkle in the background and a shooting star crosses now and then
// - a new drawing can be "celebrated": it pops in the middle with confetti and
//   knocks its neighbours away
// - guests can tap a drawing: one tap bursts it into glitter that spells out its wish,
//   then it grows back (TAPS_TO_BURST; set it higher to make the first taps fling it instead)

import { brand, hexA } from './brand'

/**
 * caption: the guest's short wish, always shown under the drawing (at most two lines).
 * name: shown only while the mouse is over the drawing.
 */
/** walk: a lamb; its legs are found in the picture and it walks on the wall. */
export type WallEngineItem = { id: string; image: string; caption?: string | null; name?: string | null; walk?: boolean }

/**
 * Find the legs at the bottom of a picture: thin opaque columns under a wide body.
 * Returns the hip line and each leg's x range, in 0..100 picture units, or null.
 */
function findLegs(img: HTMLImageElement): { hip: number; runs: [number, number][] } | null {
  const N = 100
  const c = document.createElement('canvas')
  c.width = c.height = N
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  g.drawImage(img, 0, 0, N, N)
  let data: Uint8ClampedArray
  try {
    data = g.getImageData(0, 0, N, N).data
  } catch {
    return null // the picture is not readable here
  }
  const runsAt = (y: number) => {
    const out: [number, number][] = []
    let start = -1
    for (let x = 0; x <= N; x++) {
      const on = x < N && data[(y * N + x) * 4 + 3] > 128
      if (on && start < 0) start = x
      if (!on && start >= 0) {
        out.push([start, x - 1])
        start = -1
      }
    }
    return out
  }
  let feet = -1
  for (let y = N - 1; y >= 0 && feet < 0; y--) if (runsAt(y).length) feet = y
  if (feet < 0) return null
  // walk up from the feet until a row is mostly one wide run: that is the body
  let hip = -1
  for (let y = feet; y > feet - 40 && y > 0; y--) {
    const widest = Math.max(0, ...runsAt(y).map(([a, b]) => b - a + 1))
    if (widest > 30) {
      hip = y + 1
      break
    }
  }
  if (hip < 0 || feet - hip < 4) return null
  const runs = runsAt(Math.round((hip + feet) / 2)).filter(([a, b]) => b - a + 1 <= 18)
  return runs.length >= 2 && runs.length <= 6 ? { hip, runs } : null
}
export type Rect = { left: number; top: number; right: number; bottom: number }

export type WallEngineOptions = {
  /** Size of a drawing in px, from its id (stable per drawing). */
  sizeFor: (id: string, viewW: number, viewH: number) => number
  /** Areas drawings must stay out of (title, QR card), in px relative to the root. */
  obstacles?: () => Rect[]
  /** Called when a drawing is tapped. Return true to take over the tap (the staff "hide" mode). */
  onItemClick?: (id: string) => boolean | void
  /** Called when a drawing bursts into glitter (tap, phone button, or the automatic burst). */
  onBurst?: (id: string) => void
  /** Calmer motion for viewers who ask for reduced motion. */
  reducedMotion?: boolean
}

export type WallEngine = {
  sync(items: WallEngineItem[]): void
  celebrate(id: string): void
  /** Burst a drawing into glitter that spells its wish (as if tapped). False if it is not ready. */
  burst(id: string): boolean
  gust(direction?: 1 | -1): void
  shootingStar(): void
  destroy(): void
}

type Body = {
  id: string
  el: HTMLDivElement
  x: number
  y: number
  hx: number // home spot, as a fraction of the screen: a soft spring pulls the
  hy: number // drawing back here, so the wall stays evenly filled after gusts
  vx: number
  vy: number
  size: number
  r: number
  rot: number
  vrot: number
  squash: number
  vsquash: number
  appear: number // 0..1 grow-in
  leaving: number // >0 while shrinking out
  f1: number
  f2: number
  f3: number
  p1: number
  p2: number
  p3: number
  speed: number
  caption: string | null
  name: string | null
  taps: number
  lastTap: number
  launch: number // seconds left of a tap launch: faster, less pull toward home
  popped: boolean // burst into glitter, hidden until it grows back
  walks: boolean // has walking legs: waddles side to side with little hops
}

type Flake = { x: number; y: number; r: number; vy: number; amp: number; ph: number; rot: number; vr: number; crystal: boolean }
type Twinkle = { x: number; y: number; s: number; f: number; p: number; sparkle: boolean; gold: boolean }
type Star = { x: number; y: number; vx: number; vy: number; age: number; life: number }
type Dust = { x: number; y: number; age: number; life: number; s: number }
type Swirl = { x: number; y: number; len: number; age: number; life: number; curl: number; dir: number; wob: number }
type Glitter = {
  x: number
  y: number
  vx: number
  vy: number
  fx: number // where the particle was when it started flying to its letter
  fy: number
  tx: number // its spot in the letters (NaN: loose glitter, never forms letters)
  ty: number
  s: number
  color: string
  ph: number
  star: boolean
}
type TextLayout = { lines: string[]; font: string; x: number; y: number; lh: number }
type Burst = { bodyId: string; age: number; parts: Glitter[]; slot: number; text: TextLayout | null }
type Confetti = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; age: number; life: number; color: string; shape: 0 | 1 | 2; s: number }

const CONFETTI_COLORS = brand.id === 'hibi'
  ? ['#fbbf24', '#4ade80', '#fef7cd', '#dc2b45', '#f9a8d4', '#ffffff']
  : [...brand.colors.map((c) => c.hex), '#ffffff']
const GLITTER_COLORS = brand.id === 'hibi'
  ? ['#fff3c4', '#f2cf74', '#fde68a', '#ffffff', '#fbbf24', '#fef7cd']
  : [brand.theme.titleMid, brand.theme.gold, brand.theme.titleTo, '#ffffff', brand.theme.accent, brand.theme.onPrimary]
const TAPS_TO_BURST = 1
const TAP_WINDOW_MS = 4000 // taps further apart than this start the count again
// a burst: glitter flies out, gathers into the wish, holds, falls, then the drawing grows back
const BURST_OUT = 0.45
const BURST_GATHER = 1.5
const BURST_HOLD = 8.1 // the wish stays up about 6.5 s
const BURST_FALL = 9.4
// after the glitter falls, the plain gold wish stays on its own a little longer
const TEXT_LINGER = 2.1
const BURST_RESPAWN = BURST_HOLD + TEXT_LINGER + 0.2
const MAX_GLITTER = 500
// how bouncy things are (1 = the original feel); lower = softer bounces
const BOUNCE = 0.56
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export function createWallEngine(root: HTMLElement, opts: WallEngineOptions): WallEngine {
  const calm = !!opts.reducedMotion
  const back = document.createElement('canvas')
  const layer = document.createElement('div')
  const front = document.createElement('canvas')
  for (const [el, z] of [
    [back, '1'],
    [layer, '2'],
    [front, '4'],
  ] as const) {
    Object.assign(el.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: z, pointerEvents: 'none' })
    root.appendChild(el)
  }
  const bctx = back.getContext('2d')!
  const fctx = front.getContext('2d')!

  let W = 0
  let H = 0
  let dpr = 1
  const bodies = new Map<string, Body>()
  let flakes: Flake[] = []
  let twinkles: Twinkle[] = []
  const stars: Star[] = []
  const dust: Dust[] = []
  const swirls: Swirl[] = []
  const confetti: Confetti[] = []
  const bursts: Burst[] = []

  let wind = 0
  let windTarget = 0
  let windDir: 1 | -1 = 1
  let gustLeft = 0
  let nextGust = rand(8, 14)
  let nextStar = rand(4, 8)
  let nextHop = rand(1.5, 3)
  let t = 0
  let last = performance.now()
  let raf = 0
  let obstacleCache: Rect[] = []
  let obstacleAge = 1000

  function resize() {
    const rect = root.getBoundingClientRect()
    W = Math.max(1, rect.width)
    H = Math.max(1, rect.height)
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    for (const c of [back, front]) {
      c.width = Math.round(W * dpr)
      c.height = Math.round(H * dpr)
    }
    const count = Math.round((W * H) / (calm ? 40000 : 16000))
    flakes = Array.from({ length: count }, () => newFlake(true))
    twinkles = Array.from({ length: Math.round((W * H) / 40000) }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      s: rand(1, 3.2),
      f: rand(0.6, 2.2),
      p: rand(0, 7),
      sparkle: Math.random() < 0.35,
      gold: Math.random() < 0.3,
    }))
    for (const b of bodies.values()) {
      b.size = opts.sizeFor(b.id, W, H)
      b.r = b.size * 0.42
      b.el.style.width = b.el.style.height = `${b.size}px`
      b.x = clamp(b.x, b.r, W - b.r)
      b.y = clamp(b.y, b.r, H - b.r)
    }
    obstacleAge = 1000
  }

  function newFlake(anywhere: boolean): Flake {
    const r = Math.random() < 0.75 ? rand(1.2, 3) : rand(3.5, 7)
    return {
      x: Math.random() * (W + 200) - 100,
      y: anywhere ? Math.random() * H : rand(-40, -10),
      r,
      vy: (calm ? 0.5 : 1) * rand(22, 40) * (0.6 + r / 5),
      amp: rand(10, 35),
      ph: rand(0, 7),
      rot: rand(0, 6.3),
      vr: rand(-0.8, 0.8),
      crystal: r > 3.4,
    }
  }

  function obstacles() {
    obstacleAge += 1
    if (obstacleAge > 30) {
      obstacleCache = opts.obstacles ? opts.obstacles() : []
      obstacleAge = 0
    }
    return obstacleCache
  }

  // Best of several random candidates, as far as possible from other drawings' homes
  // and outside the title and card: spreads homes evenly over the wall.
  function freeSpot(r: number) {
    let best = { x: W / 2, y: H / 2, score: -Infinity }
    const obs = obstacles()
    for (let i = 0; i < 40; i++) {
      const x = rand(r, W - r)
      const y = rand(r, H - r)
      let score = Infinity
      for (const b of bodies.values()) {
        if (b.leaving || b.popped) continue
        score = Math.min(score, Math.hypot(b.hx * W - x, b.hy * H - y) - b.r - r)
      }
      for (const o of obs) {
        if (x + r > o.left && x - r < o.right && y + r > o.top && y - r < o.bottom) score = -1e6
      }
      if (score > best.score) best = { x, y, score }
    }
    return best
  }

  // the keyframes for walking legs, added to the page once
  function ensureLegStyle() {
    if (document.getElementById('wall-leg-style')) return
    const st = document.createElement('style')
    st.id = 'wall-leg-style'
    st.textContent = '@keyframes wallLegSwing { 0%, 100% { transform: rotate(16deg) } 50% { transform: rotate(-16deg) } }'
    document.head.appendChild(st)
  }

  function addBody(item: WallEngineItem) {
    const el = document.createElement('div')
    const size = opts.sizeFor(item.id, W, H)
    Object.assign(el.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: `${size}px`,
      height: `${size}px`,
      willChange: 'transform',
      // drawings take the pointer so the name can show on hover
      pointerEvents: 'auto',
      cursor: 'pointer',
      touchAction: 'manipulation',
    })
    // The drawing is painted once into a canvas with its shadow baked in: a CSS
    // drop-shadow on 50+ moving images costs a quarter of the frame rate on weak screens.
    const img = new Image()
    img.decoding = 'async'
    const cv = document.createElement('canvas')
    cv.dataset.wallItem = item.id
    Object.assign(cv.style, { position: 'absolute', left: '-10%', top: '-10%', width: '120%', height: '120%', display: 'block' })
    el.appendChild(cv)
    // A lamb's legs are found in the picture, cut out into their own canvases behind the
    // body, and swung in turn while the body waddles (see the transform loop)
    const walk = !!item.walk && !calm
    const tagRef: { el: HTMLElement | null } = { el: null }
    img.onload = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const px = Math.round(size * 1.2 * dpr)
      const pad = px / 12
      const span = px - pad * 2
      const paint = (target: HTMLCanvasElement, clip?: (c: CanvasRenderingContext2D) => void) => {
        target.width = target.height = px
        const c = target.getContext('2d')
        if (!c) return
        if (clip) {
          c.beginPath()
          clip(c)
          c.clip('evenodd')
        }
        c.shadowColor = 'rgba(0,0,0,.35)'
        c.shadowBlur = 10 * dpr
        c.shadowOffsetY = 6 * dpr
        c.drawImage(img, pad, pad, span, span)
      }
      if (!walk) return paint(cv)
      paint(cv)
      // read the legs from a CORS copy of the picture (the shown one may be cross-origin)
      const probe = new Image()
      probe.crossOrigin = 'anonymous'
      probe.onload = () => {
        const legs = findLegs(probe)
        if (!legs) return
        b.walks = true
        if (tagRef.el) tagRef.el.style.top = '101%' // under the hooves
        ensureLegStyle()
        const u = (v: number) => pad + (v / 100) * span
        const at = (v: number) => (1 / 12 + (v / 100) * (10 / 12)) * 100
        // the body: everything except the leg columns below the hips
        paint(cv, (c) => {
          c.rect(0, 0, px, px)
          for (const [x0, x1] of legs.runs) c.rect(u(x0 - 1), u(legs.hip), u(x1 + 1) - u(x0 - 1), px - u(legs.hip))
        })
        legs.runs.forEach(([x0, x1], i) => {
          // each leg gets a small canvas of its own, just big enough for the leg and its shadow
          const lx = u(x0 - 1)
          const ly = u(legs.hip - 5)
          const lw = u(x1 + 1) - lx
          const lh = px - ly
          const leg = document.createElement('canvas')
          leg.width = Math.max(1, Math.round(lw))
          leg.height = Math.max(1, Math.round(lh))
          const pct = (v: number) => `${(v / px) * 120 - 10}%`
          Object.assign(leg.style, {
            position: 'absolute',
            left: pct(lx),
            top: pct(ly),
            width: `${(lw / px) * 120}%`,
            height: `${(lh / px) * 120}%`,
            display: 'block',
            // swing from the hip
            transformOrigin: `50% ${((u(legs.hip - 2) - ly) / lh) * 100}%`,
            animation: `wallLegSwing .62s ease-in-out ${i % 2 ? '-.31s' : '0s'} infinite`,
          })
          el.insertBefore(leg, cv)
          const c = leg.getContext('2d')
          if (!c) return
          c.translate(-lx, -ly)
          c.shadowColor = 'rgba(0,0,0,.35)'
          c.shadowBlur = 10 * dpr
          c.shadowOffsetY = 6 * dpr
          c.drawImage(img, pad, pad, span, span)
        })
      }
      probe.src = item.image
    }
    img.src = item.image
    // Guest text is set with textContent, so it always stays plain text.
    const fontPx = Math.round(Math.min(15, Math.max(11, size * 0.08)))
    if (item.caption) {
      // the wish: a small tag under the drawing, at most two lines
      const tag = document.createElement('div')
      tag.textContent = item.caption
      Object.assign(tag.style, {
        position: 'absolute',
        left: '50%',
        top: '95%',
        transform: 'translateX(-50%)',
        width: 'max-content',
        maxWidth: `${Math.round(size * 1.25)}px`,
        padding: `${Math.max(2, Math.round(size * 0.018))}px ${Math.max(6, Math.round(size * 0.05))}px`,
        borderRadius: `${fontPx}px`,
        background: 'rgb(var(--w-on-primary) / .94)',
        color: 'rgb(var(--w-canvas))',
        border: '1px solid rgb(var(--w-gold2) / .8)',
        boxShadow: '0 3px 8px rgba(0,0,0,.3)',
        font: `600 ${fontPx}px/1.3 var(--font-wall-thai, Mali), system-ui, sans-serif`,
        textAlign: 'center',
        overflowWrap: 'anywhere',
        display: '-webkit-box',
        webkitBoxOrient: 'vertical',
        webkitLineClamp: '2',
        overflow: 'hidden',
        pointerEvents: 'none',
      })
      el.appendChild(tag)
      tagRef.el = tag
    }
    if (item.name) {
      // the name: a gold label above the drawing, shown while the mouse is over it
      const label = document.createElement('div')
      label.textContent = item.name
      Object.assign(label.style, {
        position: 'absolute',
        left: '50%',
        bottom: '100%',
        transform: 'translate(-50%, 4px)',
        whiteSpace: 'nowrap',
        padding: `3px ${fontPx * 0.8}px`,
        borderRadius: '999px',
        background: 'rgb(var(--w-wall-deep) / .92)',
        color: 'rgb(var(--w-gold))',
        border: '1px solid rgb(var(--w-gold) / .7)',
        boxShadow: '0 3px 8px rgba(0,0,0,.35)',
        font: `600 ${fontPx}px/1.3 var(--font-wall-thai, Mali), system-ui, sans-serif`,
        opacity: '0',
        transition: 'opacity .15s, transform .15s',
        pointerEvents: 'none',
      })
      el.appendChild(label)
      el.addEventListener('pointerenter', () => {
        label.style.opacity = '1'
        label.style.transform = 'translate(-50%, -4px)'
        el.style.zIndex = '5'
      })
      el.addEventListener('pointerleave', () => {
        label.style.opacity = '0'
        label.style.transform = 'translate(-50%, 4px)'
        el.style.zIndex = ''
      })
    }
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      if (opts.onItemClick?.(item.id) === true) return
      tap(item.id, e.clientX, e.clientY)
    })
    // quick taps on a drawing must not count as the wall's double-click (full screen)
    el.addEventListener('dblclick', (e) => e.stopPropagation())
    layer.appendChild(el)
    const r = size * 0.42
    const spot = freeSpot(r)
    const ang = rand(0, Math.PI * 2)
    const speed = rand(18, 42) * (calm ? 0.3 : 1)
    const b: Body = {
      id: item.id,
      el,
      x: spot.x,
      y: spot.y,
      hx: spot.x / W,
      hy: spot.y / H,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      size,
      r,
      rot: rand(-12, 12),
      vrot: 0,
      squash: 0,
      vsquash: 0,
      appear: 0,
      leaving: 0,
      f1: rand(0.08, 0.2),
      f2: rand(0.08, 0.2),
      f3: rand(0.3, 0.7),
      p1: rand(0, 7),
      p2: rand(0, 7),
      p3: rand(0, 7),
      speed,
      caption: item.caption?.trim() || null,
      name: item.name?.trim() || null,
      taps: 0,
      lastTap: 0,
      launch: 0,
      popped: false,
      walks: false, // set once its legs are found
    }
    bodies.set(item.id, b)
    return b
  }

  function hit(b: Body, strength: number) {
    const s = clamp(strength / 260, 0, 2.2)
    b.vsquash += s * (Math.random() < 0.5 ? 1 : -1) * 2.2
    b.vrot += rand(-1, 1) * s * 90
  }

  function step(dt: number) {
    t += dt
    const obs = obstacles()

    // wind gusts
    nextGust -= dt
    if (!calm && nextGust <= 0) {
      gust()
      nextGust = rand(16, 30)
    }
    if (gustLeft > 0) {
      gustLeft -= dt
      windTarget = windDir * (gustLeft > 1.2 ? 1 : gustLeft / 1.2)
    } else windTarget = 0
    wind += (windTarget - wind) * Math.min(1, dt * 1.6)

    // shooting stars
    nextStar -= dt
    if (!calm && nextStar <= 0) {
      shootingStar()
      nextStar = rand(6, 13)
    }

    // a random drawing hops for joy
    nextHop -= dt
    if (!calm && nextHop <= 0 && bodies.size) {
      const list = [...bodies.values()].filter((b) => !b.leaving && !b.popped && b.appear >= 1)
      const b = list[Math.floor(Math.random() * list.length)]
      if (b) {
        b.vy -= rand(160, 260) * BOUNCE
        b.vx += rand(-80, 80) * BOUNCE
        b.vsquash += 3.2 * BOUNCE
        b.vrot += rand(-1, 1) * 260
      }
      nextHop = rand(1.6, 3.2)
    }

    // drawings
    for (const b of bodies.values()) {
      if (b.leaving || b.popped) continue
      b.appear = Math.min(1, b.appear + dt * 1.6)
      b.launch = Math.max(0, b.launch - dt)
      const free = b.launch > 0 ? 0.15 : 1 // a launched drawing flies freely for a moment
      // gentle wander toward a slowly turning target velocity
      const tx = Math.sin(t * b.f1 * 6.28 + b.p1) * b.speed
      const ty = Math.cos(t * b.f2 * 6.28 + b.p2) * b.speed
      const k = Math.min(1, dt * 0.7) * free
      b.vx += (tx - b.vx) * k
      b.vy += (ty - b.vy) * k
      // soft spring back toward home
      b.vx += (b.hx * W - b.x) * 0.3 * dt * free
      b.vy += (b.hy * H - b.y) * 0.3 * dt * free
      // wind pushes small drawings more
      b.vx += wind * 260 * dt * (70 / b.r)
      const sp = Math.hypot(b.vx, b.vy)
      const cap = b.launch > 0 ? 1600 * BOUNCE : 700
      if (sp > cap) {
        b.vx *= cap / sp
        b.vy *= cap / sp
      }
      b.x += b.vx * dt
      b.y += b.vy * dt

      // screen edges
      if (b.x - b.r < 0) {
        b.x = b.r
        if (b.vx < 0) { hit(b, -b.vx); b.vx = -b.vx * 0.85 * BOUNCE }
      } else if (b.x + b.r > W) {
        b.x = W - b.r
        if (b.vx > 0) { hit(b, b.vx); b.vx = -b.vx * 0.85 * BOUNCE }
      }
      if (b.y - b.r < 0) {
        b.y = b.r
        if (b.vy < 0) { hit(b, -b.vy); b.vy = -b.vy * 0.85 * BOUNCE }
      } else if (b.y + b.r > H) {
        b.y = H - b.r
        if (b.vy > 0) { hit(b, b.vy); b.vy = -b.vy * 0.85 * BOUNCE }
      }

      // title and QR card
      for (const o of obs) {
        const cx = clamp(b.x, o.left, o.right)
        const cy = clamp(b.y, o.top, o.bottom)
        let nx = b.x - cx
        let ny = b.y - cy
        let d = Math.hypot(nx, ny)
        if (d >= b.r) continue
        if (d === 0) {
          // centre inside the box: leave by the nearest side
          const out = [b.x - o.left, o.right - b.x, b.y - o.top, o.bottom - b.y]
          const i = out.indexOf(Math.min(...out))
          nx = [-1, 1, 0, 0][i]
          ny = [0, 0, -1, 1][i]
          d = 0
          b.x = [o.left, o.right, b.x, b.x][i] + nx * b.r
          b.y = [b.y, b.y, o.top, o.bottom][i] + ny * b.r
        } else {
          nx /= d
          ny /= d
          b.x = cx + nx * b.r
          b.y = cy + ny * b.r
        }
        const vn = b.vx * nx + b.vy * ny
        if (vn < 0) {
          b.vx -= (1 + 0.85 * BOUNCE) * vn * nx
          b.vy -= (1 + 0.85 * BOUNCE) * vn * ny
          hit(b, -vn)
        }
      }

      // jelly squash and wobbly tilt (springs)
      b.vsquash += (-320 * b.squash - 9 * b.vsquash) * dt
      b.squash += b.vsquash * dt
      b.squash = clamp(b.squash, -0.35, 0.35)
      const tilt = Math.sin(t * b.f3 + b.p3) * 8 + wind * 16
      b.vrot += ((tilt - b.rot) * 30 - b.vrot * 5) * dt
      b.rot += b.vrot * dt
    }

    // drawings bump into each other
    const list = [...bodies.values()].filter((b) => !b.leaving && !b.popped)
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const c = list[j]
        const dx = c.x - a.x
        const dy = c.y - a.y
        const min = (a.r + c.r) * Math.min(a.appear, c.appear, 1)
        const d2 = dx * dx + dy * dy
        if (d2 === 0) continue
        // personal space: a soft push keeps drawings spread over the wall, so after a
        // gust or a confetti burst they drift back apart instead of staying bunched up
        const reach = (a.r + c.r) * 1.7
        if (d2 >= reach * reach) continue
        const d = Math.sqrt(d2)
        const nx = dx / d
        const ny = dy / d
        const soft = (1 - d / reach) * 90 * dt
        a.vx -= nx * soft
        a.vy -= ny * soft
        c.vx += nx * soft
        c.vy += ny * soft
        if (d >= min) continue
        const ma = a.r * a.r
        const mc = c.r * c.r
        const push = min - d
        a.x -= nx * push * (mc / (ma + mc))
        a.y -= ny * push * (mc / (ma + mc))
        c.x += nx * push * (ma / (ma + mc))
        c.y += ny * push * (ma / (ma + mc))
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny
        if (rv < 0) {
          const imp = (-(1 + 0.9 * BOUNCE) * rv) / (1 / ma + 1 / mc)
          a.vx -= (imp / ma) * nx
          a.vy -= (imp / ma) * ny
          c.vx += (imp / mc) * nx
          c.vy += (imp / mc) * ny
          hit(a, -rv)
          hit(c, -rv)
          // a launched drawing passes some of its kick on, so it can knock others flying
          if (a.launch > 0 || c.launch > 0) {
            const t2 = Math.max(a.launch, c.launch) * 0.7
            a.launch = Math.max(a.launch, t2)
            c.launch = Math.max(c.launch, t2)
          }
        }
      }
    }

    // apply transforms
    for (const b of bodies.values()) {
      if (b.leaving) {
        b.leaving += dt
        const k = Math.max(0, 1 - b.leaving / 0.45)
        b.el.style.opacity = String(k)
        b.el.style.transform = `translate3d(${b.x - b.size / 2}px,${b.y - b.size / 2}px,0) rotate(${b.rot}deg) scale(${k})`
        if (b.leaving > 0.45) {
          b.el.remove()
          bodies.delete(b.id)
        }
        continue
      }
      if (b.popped) continue
      const a = b.appear
      const grow = a >= 1 ? 1 : 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2) // ease-out-back
      const breathe = 1 + Math.sin(t * 1.7 + b.p3) * 0.015
      let bob = Math.sin(t * 1.3 + b.p1) * 3
      let rot = b.rot
      if (b.walks) {
        // a waddle in step with the legs (.62 s a stride): rock side to side, hop on each step
        const step = (t * Math.PI * 2) / 0.62
        rot += Math.sin(step) * 5
        bob -= Math.abs(Math.sin(step)) * b.size * 0.03
      }
      const sx = grow * breathe * (1 + b.squash)
      const sy = grow * breathe * (1 - b.squash)
      b.el.style.transform = `translate3d(${b.x - b.size / 2}px,${b.y - b.size / 2 + bob}px,0) rotate(${rot}deg) scale(${sx},${sy})`
    }

    // particles
    for (const f of flakes) {
      f.y += f.vy * dt
      f.x += (Math.sin(t * 0.9 + f.ph) * f.amp * 0.6 + wind * 260 * (0.5 + f.r / 6)) * dt
      f.rot += f.vr * dt
      if (f.y > H + 12 || f.x < -120 || f.x > W + 120) Object.assign(f, newFlake(false))
    }
    if (Math.abs(wind) > 0.25 && Math.random() < dt * 9 * Math.abs(wind)) {
      swirls.push({
        x: windDir > 0 ? rand(-200, W * 0.3) : rand(W * 0.7, W + 200),
        y: rand(H * 0.1, H * 0.85),
        len: rand(180, 380),
        age: 0,
        life: rand(1.2, 2),
        curl: rand(22, 42),
        dir: windDir,
        wob: rand(0, 7),
      })
    }
    for (let i = swirls.length - 1; i >= 0; i--) {
      const s = swirls[i]
      s.age += dt
      s.x += s.dir * rand(620, 760) * dt
      if (s.age > s.life) swirls.splice(i, 1)
    }
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i]
      s.age += dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (Math.random() < dt * 40) dust.push({ x: s.x, y: s.y, age: 0, life: rand(0.5, 1.1), s: rand(1, 2.4) })
      if (s.age > s.life) stars.splice(i, 1)
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      dust[i].age += dt
      if (dust[i].age > dust[i].life) dust.splice(i, 1)
    }
    stepBursts(dt)
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i]
      c.age += dt
      c.vy += 520 * dt
      c.vx *= 1 - dt * 1.2
      c.vy *= 1 - dt * 0.6
      c.vx += wind * 200 * dt
      c.x += c.vx * dt
      c.y += c.vy * dt
      c.rot += c.vr * dt
      if (c.age > c.life || c.y > H + 30) confetti.splice(i, 1)
    }
  }

  function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
    ctx.beginPath()
    ctx.moveTo(x, y - s * 2.6)
    ctx.quadraticCurveTo(x, y, x + s * 2.6, y)
    ctx.quadraticCurveTo(x, y, x, y + s * 2.6)
    ctx.quadraticCurveTo(x, y, x - s * 2.6, y)
    ctx.quadraticCurveTo(x, y, x, y - s * 2.6)
    ctx.fill()
  }

  function heart(ctx: CanvasRenderingContext2D, s: number) {
    ctx.beginPath()
    ctx.moveTo(0, s * 0.9)
    ctx.bezierCurveTo(-s * 1.3, 0, -s * 0.9, -s * 1.1, 0, -s * 0.4)
    ctx.bezierCurveTo(s * 0.9, -s * 1.1, s * 1.3, 0, 0, s * 0.9)
    ctx.fill()
  }

  function render() {
    // back layer: twinkling stars and shooting stars
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    bctx.clearRect(0, 0, W, H)
    for (const s of twinkles) {
      const a = 0.15 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.f + s.p))
      bctx.globalAlpha = a
      bctx.fillStyle = s.gold ? '#fde68a' : '#fef7cd'
      if (s.sparkle) sparkle(bctx, s.x, s.y, s.s)
      else {
        bctx.beginPath()
        bctx.arc(s.x, s.y, s.s * 0.6, 0, 6.3)
        bctx.fill()
      }
    }
    for (const d of dust) {
      bctx.globalAlpha = (1 - d.age / d.life) * 0.9
      bctx.fillStyle = '#fef3c7'
      sparkle(bctx, d.x, d.y, d.s)
    }
    for (const s of stars) {
      const k = s.age / s.life
      const fade = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4)
      const sp = Math.hypot(s.vx, s.vy)
      const tx = s.x - (s.vx / sp) * 340
      const ty = s.y - (s.vy / sp) * 340
      const g = bctx.createLinearGradient(s.x, s.y, tx, ty)
      g.addColorStop(0, `rgba(255,250,220,${0.95 * fade})`)
      g.addColorStop(1, 'rgba(255,250,220,0)')
      bctx.globalAlpha = 1
      bctx.strokeStyle = g
      bctx.lineWidth = 5
      bctx.lineCap = 'round'
      bctx.beginPath()
      bctx.moveTo(s.x, s.y)
      bctx.lineTo(tx, ty)
      bctx.stroke()
      bctx.globalAlpha = fade
      bctx.fillStyle = '#fffbeb'
      bctx.shadowColor = '#fde68a'
      bctx.shadowBlur = 18
      sparkle(bctx, s.x, s.y, 4.5)
      bctx.shadowBlur = 0
    }
    bctx.globalAlpha = 1

    // front layer: snow, wind swirls, confetti
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    fctx.clearRect(0, 0, W, H)
    fctx.lineCap = 'round'
    for (const f of flakes) {
      fctx.globalAlpha = f.crystal ? 0.85 : 0.6
      if (f.crystal) {
        fctx.strokeStyle = '#ffffff'
        fctx.lineWidth = Math.max(1, f.r / 4)
        fctx.save()
        fctx.translate(f.x, f.y)
        fctx.rotate(f.rot)
        fctx.beginPath()
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI / 3) * k
          const cx = Math.cos(a) * f.r
          const sy = Math.sin(a) * f.r
          fctx.moveTo(-cx, -sy)
          fctx.lineTo(cx, sy)
          // little branches
          for (const e of [1, -1]) {
            const bx = cx * 0.55 * e
            const by = sy * 0.55 * e
            const a2 = a + (e > 0 ? 0 : Math.PI)
            fctx.moveTo(bx, by)
            fctx.lineTo(bx + Math.cos(a2 + 0.7) * f.r * 0.35, by + Math.sin(a2 + 0.7) * f.r * 0.35)
            fctx.moveTo(bx, by)
            fctx.lineTo(bx + Math.cos(a2 - 0.7) * f.r * 0.35, by + Math.sin(a2 - 0.7) * f.r * 0.35)
          }
        }
        fctx.stroke()
        fctx.restore()
      } else {
        fctx.fillStyle = '#ffffff'
        fctx.beginPath()
        fctx.arc(f.x, f.y, f.r, 0, 6.3)
        fctx.fill()
      }
    }
    for (const s of swirls) {
      const k = s.age / s.life
      fctx.globalAlpha = Math.sin(k * Math.PI) * 0.6 * Math.min(1, Math.abs(wind) * 1.5)
      fctx.strokeStyle = '#ffffff'
      fctx.lineWidth = 3.5
      fctx.beginPath()
      const steps = 18
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        const x = s.x - s.dir * s.len * (1 - u)
        const y = s.y + Math.sin(u * 5 + s.wob + t * 2) * 6
        if (i === 0) fctx.moveTo(x, y)
        else fctx.lineTo(x, y)
      }
      // little curl at the head of the gust
      const hx = s.x
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 1.6
        fctx.lineTo(hx + s.dir * Math.sin(a) * s.curl * 0.6, s.y - (1 - Math.cos(a)) * s.curl * 0.5)
      }
      fctx.stroke()
    }
    for (const c of confetti) {
      fctx.globalAlpha = Math.min(1, (c.life - c.age) / 0.6)
      fctx.fillStyle = c.color
      fctx.save()
      fctx.translate(c.x, c.y)
      fctx.rotate(c.rot)
      if (c.shape === 0) fctx.fillRect(-c.s, -c.s * 0.5, c.s * 2, c.s)
      else if (c.shape === 1) sparkle(fctx, 0, 0, c.s * 0.8)
      else heart(fctx, c.s)
      fctx.restore()
    }
    renderBursts()
    fctx.globalAlpha = 1
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    step(dt)
    render()
    raf = requestAnimationFrame(frame)
  }

  // ---- tapping: launch, then burst into the wish in glitter ----

  function tap(id: string, clientX: number, clientY: number) {
    const b = bodies.get(id)
    if (!b || b.leaving || b.popped || b.appear < 0.6) return
    const rect = root.getBoundingClientRect()
    const px = clientX - rect.left
    const py = clientY - rect.top
    const now = performance.now()
    b.taps = now - b.lastTap > TAP_WINDOW_MS ? 1 : b.taps + 1
    b.lastTap = now
    // little sparkle where the finger landed
    for (let i = 0; i < 3; i++) {
      const a = rand(0, Math.PI * 2)
      const s = rand(80, 240)
      confetti.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, rot: rand(0, 6.3), vr: rand(-9, 9), age: 0, life: rand(0.5, 0.9), color: GLITTER_COLORS[i % GLITTER_COLORS.length], shape: 1, s: rand(3, 5) })
    }
    if (b.taps >= TAPS_TO_BURST) {
      burst(b)
      return
    }
    // shoot away from the finger: tap the left edge and it flies right
    let dx = b.x - px
    let dy = b.y - py
    const d = Math.hypot(dx, dy)
    if (d < b.r * 0.15) {
      const a = rand(0, Math.PI * 2)
      dx = Math.cos(a)
      dy = Math.sin(a)
    } else {
      dx /= d
      dy /= d
    }
    const power = (calm ? 500 : 1150) * BOUNCE * (0.85 + 0.3 * Math.min(1, d / b.r))
    b.vx = dx * power
    b.vy = dy * power
    b.launch = 1.4
    b.vsquash += 4.5
    b.vrot += (dx >= 0 ? 1 : -1) * rand(300, 520)
  }

  // Lay the text out in a hidden canvas and pick points on its letters.
  function letterPoints(text: string, cx: number, cy: number): { pts: [number, number][]; layout: TextLayout | null } {
    const fontFamily = getComputedStyle(root).fontFamily || 'sans-serif'
    const maxW = W * 0.86
    let fs = Math.round(Math.min(W, H) * 0.1)
    const c = document.createElement('canvas')
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return { pts: [], layout: null }
    // wrap at spaces where possible, otherwise between characters
    let split = false // a word had to be broken across lines
    const lines = (size: number) => {
      g.font = `700 ${size}px ${fontFamily}`
      const out: string[] = []
      let line = ''
      split = false
      for (const word of text.split(/(\s+)/)) {
        if (!word) continue
        if (g.measureText(line + word).width <= maxW) {
          line += word
          continue
        }
        if (line.trim()) out.push(line.trim())
        line = ''
        for (const ch of Array.from(word.trimStart())) {
          if (g.measureText(line + ch).width > maxW && line) {
            split = true
            out.push(line)
            line = ch
          } else line += ch
        }
      }
      if (line.trim()) out.push(line.trim())
      return out
    }
    let ls = lines(fs)
    // shrink rather than break a word, down to a size still readable across the room
    const minFs = Math.max(18, Math.round(Math.min(W, H) * 0.055))
    while ((ls.length > 2 || split) && fs > minFs) ls = lines((fs = Math.max(minFs, Math.round(fs * 0.9))))
    if (ls.length > 2) ls = [ls[0], ls[1].slice(0, -1) + '…']
    const lh = fs * 1.25
    const tw = Math.ceil(Math.max(...ls.map((l) => g.measureText(l).width))) + 8
    const th = Math.ceil(lh * ls.length) + 8
    c.width = tw
    c.height = th
    g.font = `700 ${fs}px ${fontFamily}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#000'
    g.strokeStyle = '#000'
    g.lineWidth = Math.max(2, fs * 0.07) // thicker strokes: dots read better as letters
    g.lineJoin = 'round'
    ls.forEach((l, i) => {
      g.strokeText(l, tw / 2, 4 + lh * (i + 0.5))
      g.fillText(l, tw / 2, 4 + lh * (i + 0.5))
    })
    const data = g.getImageData(0, 0, tw, th).data
    let step = Math.max(4, Math.round(fs / 8.5))
    let pts: [number, number][] = []
    for (;;) {
      pts = []
      // staggered rows spread the dots evenly over the letters
      const rowH = Math.max(2, Math.round(step * 0.87))
      for (let y = 0, row = 0; y < th; y += rowH, row++)
        for (let x = row % 2 ? Math.round(step / 2) : 0; x < tw; x += step) if (data[(y * tw + x) * 4 + 3] > 128) pts.push([x, y])
      if (pts.length <= MAX_GLITTER || step > 40) break
      step += 1
    }
    const ox = clamp(cx, tw / 2 + 10, W - tw / 2 - 10) - tw / 2
    const oy = clamp(cy, th / 2 + 10, H - th / 2 - 10) - th / 2
    return {
      pts: pts.map(([x, y]) => [ox + x, oy + y] as [number, number]),
      layout: { lines: ls, font: `700 ${fs}px ${fontFamily}`, x: ox + tw / 2, y: oy + 4, lh },
    }
  }

  function burst(b: Body) {
    opts.onBurst?.(b.id)
    b.popped = true
    b.taps = 0
    b.launch = 0
    b.el.style.opacity = '0'
    b.el.style.pointerEvents = 'none'
    // knock the neighbours away
    for (const o of bodies.values()) {
      if (o === b || o.leaving || o.popped) continue
      const dx = o.x - b.x
      const dy = o.y - b.y
      const d = Math.hypot(dx, dy) || 1
      const reach = Math.min(W, H) * 0.35
      if (d < reach) {
        const k = (1 - d / reach) * 700
        o.vx += (dx / d) * k
        o.vy += (dy / d) * k
        hit(o, k)
      }
    }
    // the wish spells out in a free band: middle first, then above, then below
    const used = new Set(bursts.filter((x) => x.age < BURST_HOLD + TEXT_LINGER).map((x) => x.slot))
    const slot = [0, 1, 2].find((s) => !used.has(s)) ?? -1
    const ty = slot === -1 ? b.y : H * [0.5, 0.32, 0.68][slot]
    const text = b.caption || (b.name ? `จาก ${b.name}` : 'Merry Christmas')
    const { pts, layout } = letterPoints(text, W / 2, ty)
    const parts: Glitter[] = []
    const loose = calm ? 0 : 20
    for (let i = 0; i < pts.length + loose; i++) {
      const a = rand(0, Math.PI * 2)
      const s = rand(150, 900)
      const p = pts[i]
      parts.push({
        x: b.x + rand(-b.r, b.r) * 0.5,
        y: b.y + rand(-b.r, b.r) * 0.5,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 120,
        fx: 0,
        fy: 0,
        tx: p ? p[0] : NaN,
        ty: p ? p[1] : NaN,
        s: rand(1.1, 1.4),
        color: GLITTER_COLORS[i % GLITTER_COLORS.length],
        ph: rand(0, 7),
        star: Math.random() < 0.04,
      })
    }
    bursts.push({ bodyId: b.id, age: 0, parts, slot, text: layout })
  }

  function respawn(id: string) {
    const b = bodies.get(id)
    if (!b || b.leaving) return
    const spot = freeSpot(b.r)
    b.x = spot.x
    b.y = spot.y
    b.hx = spot.x / W
    b.hy = spot.y / H
    b.vx = b.vy = 0
    b.appear = 0
    b.popped = false
    b.el.style.opacity = '1'
    b.el.style.pointerEvents = 'auto'
    b.vsquash += 3
    // a puff of sparkle where it comes back
    for (let i = 0; i < 6; i++) {
      const a = rand(0, Math.PI * 2)
      const s = rand(120, 320)
      confetti.push({ x: b.x, y: b.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, rot: rand(0, 6.3), vr: rand(-9, 9), age: 0, life: rand(0.8, 1.4), color: GLITTER_COLORS[i % GLITTER_COLORS.length], shape: 1, s: rand(3, 6) })
    }
  }

  const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)

  function stepBursts(dt: number) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const bu = bursts[i]
      const prev = bu.age
      bu.age += dt
      for (const p of bu.parts) {
        const lettered = !Number.isNaN(p.tx)
        if (bu.age < BURST_OUT || !lettered) {
          // flying out (loose glitter keeps drifting down and fades)
          p.vx *= 1 - dt * 2.2
          p.vy = p.vy * (1 - dt * 2.2) + (lettered ? 0 : 260 * dt)
          p.vx += wind * 120 * dt
          p.x += p.vx * dt
          p.y += p.vy * dt
        } else if (bu.age < BURST_GATHER) {
          if (prev < BURST_OUT) {
            p.fx = p.x
            p.fy = p.y
          }
          const u = ease((bu.age - BURST_OUT) / (BURST_GATHER - BURST_OUT))
          // curve in from the side so the letters swirl together
          const sw = Math.sin(u * Math.PI) * 60 * Math.sin(p.ph)
          p.x = p.fx + (p.tx - p.fx) * u + sw
          p.y = p.fy + (p.ty - p.fy) * u
        } else if (bu.age < BURST_HOLD) {
          p.x = p.tx + Math.sin(t * 3 + p.ph) * 0.6
          p.y = p.ty + Math.cos(t * 2.4 + p.ph) * 0.6
          p.vx = rand(-40, 40)
          p.vy = rand(-60, 10)
        } else {
          // letters let go and sprinkle down
          p.vy += 520 * dt
          p.vx += wind * 200 * dt
          p.x += p.vx * dt
          p.y += p.vy * dt
        }
      }
      if (prev < BURST_RESPAWN && bu.age >= BURST_RESPAWN) respawn(bu.bodyId)
      if (bu.age > BURST_RESPAWN) bursts.splice(i, 1)
    }
  }

  function renderBursts() {
    if (!bursts.length) return
    fctx.save()
    // a soft gold glow of the wish behind the glitter, so it reads at a glance
    for (const bu of bursts) {
      const end = BURST_HOLD + TEXT_LINGER
      if (!bu.text || bu.age < BURST_GATHER - 0.3 || bu.age > end) continue
      const k = Math.min(1, (bu.age - (BURST_GATHER - 0.3)) / 0.6) * Math.min(1, (end - bu.age) / 0.8)
      fctx.globalAlpha = 0.9 * k
      fctx.font = bu.text.font
      fctx.textAlign = 'center'
      fctx.textBaseline = 'middle'
      fctx.shadowColor = hexA(brand.theme.gold, 0.9)
      fctx.shadowBlur = 28
      fctx.fillStyle = hexA(brand.theme.gold, 0.65)
      bu.text.lines.forEach((l, i) => fctx.fillText(l, bu.text!.x, bu.text!.y + bu.text!.lh * (i + 0.5)))
      fctx.shadowBlur = 0
    }
    fctx.globalCompositeOperation = 'lighter'
    for (const bu of bursts) {
      const fade = bu.age < BURST_HOLD ? 1 : Math.max(0, 1 - (bu.age - BURST_HOLD) / (BURST_FALL - BURST_HOLD))
      if (fade <= 0) continue
      const holding = bu.age >= BURST_GATHER && bu.age < BURST_HOLD
      for (const p of bu.parts) {
        const lettered = !Number.isNaN(p.tx)
        const life = lettered ? fade : Math.max(0, 1 - bu.age / 2.2)
        if (life <= 0) continue
        const tw = 0.8 + 0.2 * Math.sin(t * 7 + p.ph * 3)
        fctx.globalAlpha = life * (holding ? tw : 0.9)
        fctx.fillStyle = p.color
        if (p.star) sparkle(fctx, p.x, p.y, p.s * (holding ? 1.2 + tw * 0.6 : 1))
        else fctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2)
      }
    }
    fctx.restore()
  }

  function gust(direction?: 1 | -1) {
    windDir = direction ?? (Math.random() < 0.5 ? 1 : -1)
    gustLeft = rand(3.2, 4.5)
  }

  function shootingStar() {
    const fromLeft = Math.random() < 0.5
    const ang = rand(0.3, 0.6)
    const speed = rand(900, 1300)
    stars.push({
      x: fromLeft ? rand(-50, W * 0.4) : rand(W * 0.6, W + 50),
      y: rand(-20, H * 0.3),
      vx: (fromLeft ? 1 : -1) * Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      age: 0,
      life: rand(0.9, 1.3),
    })
  }

  const ro = new ResizeObserver(resize)
  ro.observe(root)
  resize()
  raf = requestAnimationFrame(frame)

  return {
    sync(items) {
      const keep = new Set(items.map((i) => i.id))
      for (const b of bodies.values()) if (!keep.has(b.id) && !b.leaving) b.leaving = 0.0001
      for (const item of items) if (!bodies.has(item.id)) addBody(item)
    },
    celebrate(id) {
      const b = bodies.get(id)
      if (!b || b.leaving || b.popped) return
      b.x = W / 2
      b.y = H / 2
      b.vx = rand(-60, 60)
      b.vy = -120
      b.appear = 0.35
      b.vsquash += 4
      b.vrot += rand(-1, 1) * 300
      for (const o of bodies.values()) {
        if (o === b || o.leaving || o.popped) continue
        const dx = o.x - b.x
        const dy = o.y - b.y
        const d = Math.hypot(dx, dy) || 1
        const reach = Math.min(W, H) * 0.45
        if (d < reach) {
          const k = (1 - d / reach) * 650
          o.vx += (dx / d) * k
          o.vy += (dy / d) * k
          hit(o, k)
        }
      }
      if (calm) return
      for (let i = 0; i < 90; i++) {
        const a = rand(0, Math.PI * 2)
        const s = rand(250, 780)
        confetti.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 220,
          rot: rand(0, 6.3),
          vr: rand(-9, 9),
          age: 0,
          life: rand(1.8, 3),
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          shape: (i % 3) as 0 | 1 | 2,
          s: rand(4, 8),
        })
      }
    },
    burst(id) {
      const b = bodies.get(id)
      if (!b || b.leaving || b.popped || b.appear < 0.6) return false
      burst(b)
      return true
    },
    gust,
    shootingStar,
    destroy() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      back.remove()
      layer.remove()
      front.remove()
      bodies.clear()
    },
  }
}
