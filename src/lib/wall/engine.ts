// Wish Wall animation engine.
// Framework-free: the wall page hands it a root element and the list of drawings,
// and it runs everything that moves:
// - drawings float, bounce off the screen edges, the title, the QR card and each other,
//   squish like jelly when they hit something, and now and then one hops for joy
// - snowflakes fall and sway; gusts of wind blow through with visible swirls
// - stars twinkle in the background and a shooting star crosses now and then
// - a new drawing can be "celebrated": it pops in the middle with confetti and
//   knocks its neighbours away

import { brand } from './brand'

/**
 * caption: the guest's short wish, always shown under the drawing (at most two lines).
 * name: shown only while the mouse is over the drawing.
 */
export type WallEngineItem = { id: string; image: string; caption?: string | null; name?: string | null }
export type Rect = { left: number; top: number; right: number; bottom: number }

export type WallEngineOptions = {
  /** Size of a drawing in px, from its id (stable per drawing). */
  sizeFor: (id: string, viewW: number, viewH: number) => number
  /** Areas drawings must stay out of (title, QR card), in px relative to the root. */
  obstacles?: () => Rect[]
  /** Called when a drawing is clicked (used for the staff "hide" mode). */
  onItemClick?: (id: string) => void
  /** Calmer motion for viewers who ask for reduced motion. */
  reducedMotion?: boolean
}

export type WallEngine = {
  sync(items: WallEngineItem[]): void
  celebrate(id: string): void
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
}

type Flake = { x: number; y: number; r: number; vy: number; amp: number; ph: number; rot: number; vr: number; crystal: boolean }
type Twinkle = { x: number; y: number; s: number; f: number; p: number; sparkle: boolean; gold: boolean }
type Star = { x: number; y: number; vx: number; vy: number; age: number; life: number }
type Dust = { x: number; y: number; age: number; life: number; s: number }
type Swirl = { x: number; y: number; len: number; age: number; life: number; curl: number; dir: number; wob: number }
type Confetti = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; age: number; life: number; color: string; shape: 0 | 1 | 2; s: number }

const CONFETTI_COLORS = brand.id === 'hibi'
  ? ['#fbbf24', '#4ade80', '#fef7cd', '#dc2b45', '#f9a8d4', '#ffffff']
  : [...brand.colors.map((c) => c.hex), '#ffffff']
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
        if (b.leaving) continue
        score = Math.min(score, Math.hypot(b.hx * W - x, b.hy * H - y) - b.r - r)
      }
      for (const o of obs) {
        if (x + r > o.left && x - r < o.right && y + r > o.top && y - r < o.bottom) score = -1e6
      }
      if (score > best.score) best = { x, y, score }
    }
    return best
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
      pointerEvents: opts.onItemClick || item.name ? 'auto' : 'none',
      cursor: opts.onItemClick ? 'pointer' : 'default',
    })
    // The drawing is painted once into a canvas with its shadow baked in: a CSS
    // drop-shadow on 50+ moving images costs a quarter of the frame rate on weak screens.
    const img = new Image()
    img.decoding = 'async'
    const cv = document.createElement('canvas')
    cv.dataset.wallItem = item.id
    Object.assign(cv.style, { position: 'absolute', left: '-10%', top: '-10%', width: '120%', height: '120%', display: 'block' })
    el.appendChild(cv)
    img.onload = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const px = Math.round(size * 1.2 * dpr)
      cv.width = cv.height = px
      const c = cv.getContext('2d')
      if (!c) return
      const pad = px / 12
      c.shadowColor = 'rgba(0,0,0,.35)'
      c.shadowBlur = 10 * dpr
      c.shadowOffsetY = 6 * dpr
      c.drawImage(img, pad, pad, px - pad * 2, px - pad * 2)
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
    if (opts.onItemClick) el.addEventListener('click', () => opts.onItemClick!(item.id))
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
      const list = [...bodies.values()].filter((b) => !b.leaving && b.appear >= 1)
      const b = list[Math.floor(Math.random() * list.length)]
      if (b) {
        b.vy -= rand(160, 260)
        b.vx += rand(-80, 80)
        b.vsquash += 3.2
        b.vrot += rand(-1, 1) * 260
      }
      nextHop = rand(1.6, 3.2)
    }

    // drawings
    for (const b of bodies.values()) {
      if (b.leaving) continue
      b.appear = Math.min(1, b.appear + dt * 1.6)
      // gentle wander toward a slowly turning target velocity
      const tx = Math.sin(t * b.f1 * 6.28 + b.p1) * b.speed
      const ty = Math.cos(t * b.f2 * 6.28 + b.p2) * b.speed
      const k = Math.min(1, dt * 0.7)
      b.vx += (tx - b.vx) * k
      b.vy += (ty - b.vy) * k
      // soft spring back toward home
      b.vx += (b.hx * W - b.x) * 0.3 * dt
      b.vy += (b.hy * H - b.y) * 0.3 * dt
      // wind pushes small drawings more
      b.vx += wind * 260 * dt * (70 / b.r)
      const sp = Math.hypot(b.vx, b.vy)
      if (sp > 700) {
        b.vx *= 700 / sp
        b.vy *= 700 / sp
      }
      b.x += b.vx * dt
      b.y += b.vy * dt

      // screen edges
      if (b.x - b.r < 0) {
        b.x = b.r
        if (b.vx < 0) { hit(b, -b.vx); b.vx = -b.vx * 0.85 }
      } else if (b.x + b.r > W) {
        b.x = W - b.r
        if (b.vx > 0) { hit(b, b.vx); b.vx = -b.vx * 0.85 }
      }
      if (b.y - b.r < 0) {
        b.y = b.r
        if (b.vy < 0) { hit(b, -b.vy); b.vy = -b.vy * 0.85 }
      } else if (b.y + b.r > H) {
        b.y = H - b.r
        if (b.vy > 0) { hit(b, b.vy); b.vy = -b.vy * 0.85 }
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
          b.vx -= 1.85 * vn * nx
          b.vy -= 1.85 * vn * ny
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
    const list = [...bodies.values()].filter((b) => !b.leaving)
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
          const imp = (-(1 + 0.9) * rv) / (1 / ma + 1 / mc)
          a.vx -= (imp / ma) * nx
          a.vy -= (imp / ma) * ny
          c.vx += (imp / mc) * nx
          c.vy += (imp / mc) * ny
          hit(a, -rv)
          hit(c, -rv)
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
      const a = b.appear
      const grow = a >= 1 ? 1 : 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2) // ease-out-back
      const breathe = 1 + Math.sin(t * 1.7 + b.p3) * 0.015
      const bob = Math.sin(t * 1.3 + b.p1) * 3
      const sx = grow * breathe * (1 + b.squash)
      const sy = grow * breathe * (1 - b.squash)
      b.el.style.transform = `translate3d(${b.x - b.size / 2}px,${b.y - b.size / 2 + bob}px,0) rotate(${b.rot}deg) scale(${sx},${sy})`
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
    fctx.globalAlpha = 1
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    step(dt)
    render()
    raf = requestAnimationFrame(frame)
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
      if (!b || b.leaving) return
      b.x = W / 2
      b.y = H / 2
      b.vx = rand(-60, 60)
      b.vy = -120
      b.appear = 0.35
      b.vsquash += 4
      b.vrot += rand(-1, 1) * 300
      for (const o of bodies.values()) {
        if (o === b || o.leaving) continue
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
