// Hibi motion kit. Every clip is a pure function of time: draw(t) paints the frame at t seconds.
// Motion language: ริน (pour in, two layers) · ตี (whisk in a W) · พัก (settle and hold).
const W = 1080, H = 1920, X = 80
const C = { cream: '#F5F0E4', cream2: '#F2EAD8', forest: '#2D5A3D', deep: '#1B3C26', sage: '#5B7C4B', brown: '#8B6B45', leaf: '#9CC65B', logo: '#1F3D24' }
const cv = document.getElementById('c'), c = cv.getContext('2d')
const T = window.CONTENT, img = {}
const P = Object.fromEntries(Object.entries(LOGO).map(([k, v]) => [k, new Path2D(v)]))

// ---------- time ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, p) => a + (b - a) * p
const inOut = p => (p = cl(p), p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2)
const out3 = p => 1 - (1 - cl(p)) ** 3
const in3 = p => cl(p) ** 3
const spring = (t, f = 1.7, z = .72) => { // closed form, 0 -> 1 with a soft overshoot
  if (t <= 0) return 0
  const w = 2 * Math.PI * f, d = w * Math.sqrt(1 - z * z)
  return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t))
}
const whisk = (t, dur, hz = 3.2) => t < 0 || t > dur ? 0 : Math.sin(2 * Math.PI * hz * t) * Math.sin(Math.PI * t / dur)

// ---------- drawing ----------
const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r) }
const font = (s, w = 700) => { c.font = `${w} ${s}px Hibi`; c.textBaseline = 'alphabetic'; c.textAlign = 'left' }
const fit = (s, size, w, max) => { font(size, w); const m = c.measureText(s).width; return m > max ? size * max / m : size }
/** Clip to a box filled by liquid up to p (0..1); the surface is a wave that calms as it fills. */
function pourClip(x, y, w, h, p, t) {
  c.beginPath()
  const amp = 26 * Math.sin(Math.PI * cl(p)), top = y + h - (h + 30) * p + 0
  c.moveTo(x - 4, y + h + 4)
  for (let i = 0; i <= 24; i++) { const u = i / 24; c.lineTo(x - 4 + (w + 8) * u, p >= 1 ? y - 40 : top + amp * Math.sin(u * 7 + t * 9)) }
  c.lineTo(x + w + 4, y + h + 4); c.closePath(); c.clip()
}
/** The signature entrance: a sage layer pours in, the final colour follows it. t<0 = hidden, o = exit 0..1. */
function pour(x, y, w, h, r, color, t, o = 0, lead = C.sage) {
  const f = d => out3((t - d) / .55)
  c.save()
  rr(x, y, w, h, r); c.clip()
  if (o > 0) { c.beginPath(); c.rect(x, y, w, h * (1 - in3(o))); c.clip() }
  for (const [col, p] of [[lead, f(0)], [color, f(.12)]]) if (p > 0) { c.save(); pourClip(x, y, w, h, p, t); c.fillStyle = col; c.fillRect(x, y, w, h); c.restore() }
  c.restore()
}
const seg = new Intl.Segmenter('th', { granularity: 'word' })
/** A line of text whose words rise out of a mask one after another. Thai is split on real words, never inside a cluster. */
function words(s, x, y, size, w, color, t, o = 0, step = .05) {
  font(size, w); c.fillStyle = color
  c.save(); c.beginPath(); c.rect(x - 10, y - size * 1.25, c.measureText(s).width + 20, size * 1.75); c.clip()
  if (o > 0) c.translate(0, -size * 1.9 * in3(o))
  const parts = []; let pre = ''
  for (const { segment, isWordLike } of seg.segment(s)) { if (isWordLike || !parts.length) parts.push([segment, pre]); else parts[parts.length - 1][0] += segment; pre += segment }
  parts.forEach(([p, before], i) => { const k = spring(t - i * step, 1.6, .85); if (t - i * step > 0) c.fillText(p, x + c.measureText(before).width, y + (1 - k) * size * 1.6) })
  c.restore()
}
/** One piece of the real logo. Moves and scales uniformly only (CI: no stretch, no rotation). */
const BOX = { bunny: [6, 4, 163, 246], whisk: [268, 107, 349, 244], hibi: [38, 296, 151, 347], nichi: [38, 355, 151, 424], bowl: [231, 320, 397, 415] }
function piece(k, cx, cy, s, color) {
  const b = BOX[k]; c.save(); c.translate(cx, cy); c.scale(s, s); c.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); c.fillStyle = color; c.fill(P[k], 'evenodd'); c.restore()
}
const home = (k, ox, oy, s) => { const b = BOX[k]; return [ox + (b[0] + b[2]) / 2 * s, oy + (b[1] + b[3]) / 2 * s] }

/** The logo builds itself: bowl lands, whisk whisks, Hibi hops out, the name rises. Ends on the exact official lockup. */
function logoBuild(t, ox, oy, s) {
  const cx = ox + 199 * s, cy = oy + 270 * s, go = spring(t - 1.25, 1.5, .78)
  const [bx, by] = home('bowl', ox, oy, s), [wx, wy] = home('whisk', ox, oy, s), [rx, ry] = home('bunny', ox, oy, s)
  const inB = spring(t, 1.7, .7), big = s * 1.55
  const by0 = lerp(H + 300, cy + 60 * s, inB)
  // hops out of the bowl along an arc
  const hop = spring(t - 1.4, 1.55, .74), hp = cl((t - 1.4) / .55)
  if (t > 1.4) piece('bunny', lerp(cx, rx, hop), lerp(cy + 20 * s, ry, hop) - Math.sin(Math.PI * hp) * 90 * s * .8, s * lerp(.25, 1, hop), C.logo)
  const wi = spring(t - .3, 1.9, .8), st = whisk(t - .5, .85)
  if (t > .3) piece('whisk', lerp(cx + st * 58 * s * .8, wx, go), lerp(lerp(-400, cy - 52 * s + Math.abs(st) * 10 * s, wi), wy, go), lerp(big, s, go), C.leaf)
  // foam flicks from the whisk
  for (let i = 0; i < 8; i++) {
    const a = t - .62 - i * .085; if (a < 0 || a > .6) continue
    const dir = i % 2 ? 1 : -1, v = (190 + i * 37 % 120) * s * .5
    c.fillStyle = i % 3 ? C.leaf : C.sage; c.beginPath(); c.arc(cx + dir * (60 * s + v * a), cy + 5 * s - 420 * s * .5 * a * 1.5 + 560 * s * a * a, (5 + i % 3 * 2) * s * .6 * (1 - a / .6), 0, 7); c.fill()
  }
  piece('bowl', lerp(cx, bx, go), lerp(by0, by, go), lerp(big, s, go), C.logo)
  for (const [k, d] of [['hibi', 1.85], ['nichi', 1.98]]) {
    if (t < d) continue
    const [x, y] = home(k, ox, oy, s), b = BOX[k], h = (b[3] - b[1]) * s
    c.save(); c.beginPath(); c.rect(x - 90 * s, y - h * .62, 180 * s, h * 1.24); c.clip(); piece(k, x, y + (1 - spring(t - d, 1.6, .85)) * h * 1.3, s, C.logo); c.restore()
  }
}
const exit = (t, dur, len = .4) => cl((t - (dur - len)) / len)

/** Cloth panel hung from y0, split into flaps that sway after the drop. */
function noren(x, y, w, h, n, slit, color, t, sway) {
  const fw = w / n
  c.fillStyle = color
  for (let i = 0; i < n; i++) {
    const s = sway * Math.sin(t * 5.2 - i * .7) * Math.exp(-t * 1.5) * 34 + Math.sin(t * 1.6 + i) * 3
    const g = 3, ys = y + h * slit, l = x + i * fw, r = l + fw
    c.beginPath(); c.moveTo(l - .5, y); c.lineTo(r + .5, y); c.lineTo(r + .5, ys); 
    c.quadraticCurveTo(r - g, ys + (h - h * slit) * .5, r - g + s, y + h); c.lineTo(l + g + s, y + h)
    c.quadraticCurveTo(l + g, ys + (h - h * slit) * .5, l - .5, ys); c.closePath(); c.fill()
  }
}

const soft = new Map()
/** Same image with its edges faded out, so it melts into the background. */
function feather(im) {
  if (soft.has(im)) return soft.get(im)
  const m = new OffscreenCanvas(im.width, im.height), g = m.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [[im.width, 0], [0, im.height]]) { const q = g.createLinearGradient(0, 0, x, y); q.addColorStop(0, '#0000'); q.addColorStop(.09, '#000'); q.addColorStop(.91, '#000'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, im.width, im.height) }
  soft.set(im, m); return m
}

// ---------- clips ----------
const CLIPS = {
  '01_logo-sting': { dur: 3.6, draw(t) { const s = 1.75; logoBuild(t, (W - 398 * s) / 2 - 8, 540, s) } },

  '02_hook-title': { dur: 3.2, blank: true, draw(t, { blank, end = true }) {
    const o = end ? exit(t, this.dur) : 0
    T.hook.forEach((s, i) => {
      const size = fit(s, 104, 700, 790), w = blank ? [870, 700][i] : (font(size), c.measureText(s).width + 90), h = 176, y = 440 + i * 190
      const d = t - i * .28
      pour(X, y, w, h, 34, i ? C.forest : C.cream, d, cl(o * 1.4 - (1 - i) * .3), i ? C.leaf : C.sage)
      if (!blank) words(s, X + 45, y + 120, size, 700, i ? C.cream : C.deep, d - .22, cl(o * 2.2))
    })
  } },

  '03_menu-tag': { dur: 4, blank: true, draw(t, { blank, end = true }) {
    const o = end ? exit(t, this.dur) : 0, y = 1280, h = 210, w = 880
    pour(X, y, w, h, 105, C.cream, t, o)
    const k = spring(t - .25, 1.8, .7) * (1 - in3(o * 1.5)); if (k > .01) {
      const x = X + 105, cy = y + 105
      c.fillStyle = C.forest; c.beginPath(); c.arc(x, cy, 84 * k, 0, 7); c.fill()
      piece('whisk', x + whisk(t - .55, 1) * 26, cy - 24 * k, .6 * k, C.leaf)
      piece('bowl', x, cy + 30 * k, .6 * k, C.cream)
    }
    if (!blank) {
      words(T.menu.name, X + 216, y + 98, fit(T.menu.name, 54, 700, 610), 700, C.deep, t - .35, cl(o * 2))
      words(T.menu.sub, X + 216, y + 156, fit(T.menu.sub, 37, 400, 600), 400, C.brown, t - .5, cl(o * 2))
    }
  } },

  '04_callout': { dur: 3, blank: true, draw(t, { blank, end = true }) {
    const o = end ? exit(t, this.dur) : 0, { x, y, text } = T.callout, lx = X, ly = y - 200, h = 112
    font(52, 600); const w = blank ? 440 : c.measureText(text).width + 84
    const r = spring(t, 2, .6) * (1 - in3(o)), p = inOut((t - .15) / .4) * (1 - inOut(o))
    const ex = lx + w * .62, ey = ly + h
    c.strokeStyle = C.cream; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'
    if (p > 0) { const L = Math.hypot(x - ex, 0) + (y - ey); c.save(); c.setLineDash([L * p, L * 2]); for (const [col, lw] of [[C.forest, 17], [C.cream, 7]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x - 20, y); c.lineTo(ex + 40, y); c.quadraticCurveTo(ex, y, ex, y - 40); c.lineTo(ex, ey); c.stroke() } c.restore() }
    const pulse = (t * .8) % 1
    if (r > .01) { c.strokeStyle = C.cream; c.lineWidth = 7; c.globalAlpha = (1 - pulse) * cl(r); c.beginPath(); c.arc(x, y, 20 + pulse * 46, 0, 7); c.stroke(); c.globalAlpha = 1; c.fillStyle = C.forest; c.beginPath(); c.arc(x, y, 26 * r, 0, 7); c.fill(); c.fillStyle = C.cream; c.beginPath(); c.arc(x, y, 20 * r, 0, 7); c.fill(); c.fillStyle = C.forest; c.beginPath(); c.arc(x, y, 10 * r, 0, 7); c.fill() }
    pour(lx, ly, w, h, 56, C.cream, t - .42, o)
    if (!blank) words(text, lx + 42, ly + 74, 52, 600, C.deep, t - .6, cl(o * 2))
  } },

  '05_tip-card': { dur: 5, blank: true, draw(t, { blank, end = true }) {
    const o = end ? exit(t, this.dur, .5) : 0, y = 1040, h = 400, w = 880, im = img.capy
    const k = spring(t - .5, 1.5, .62) * (1 - in3(o * 1.6)), iw = 400, ih = iw * im.height / im.width
    c.save(); c.beginPath(); c.rect(0, 0, W, y + 14); c.clip(); c.drawImage(im, X + w - iw - 40, y + 14 - ih * k, iw, ih); c.restore() // Capy peeks over the card
    pour(X, y, w, h, 48, C.cream, t, cl(o * 1.5 - .5))
    pour(X + 50, y - 44, 250, 92, 46, C.forest, t - .3, o, C.leaf)
    if (!blank) {
      font(52, 700); words(T.tip.chip, X + 175 - c.measureText(T.tip.chip).width / 2, y + 20, 52, 700, C.cream, t - .45, cl(o * 2))
      const L = T.tip.body.split('\n'), size = Math.min(...L.map(s => fit(s, 74, 700, 780)))
      L.forEach((s, i) => words(s, X + 50, y + 175 + (3 - L.length) * 20 + i * size * 1.55, size, 700, C.deep, t - .55 - i * .22, cl(o * 2)))
    }
  } },

  '06_location-noren': { dur: 4, blank: true, draw(t, { blank, end = true }) {
    const o = end ? exit(t, this.dur) : 0, x = X, y = 300, w = 600, up = -760 * in3(o)
    const rod = spring(t, 1.8, .85), drop = spring(t - .2, 1.3, .6)
    c.save(); c.translate(0, up)
    if (t > .2) noren(x + 24, y, w - 48, 400 * drop, 4, .74, C.forest, Math.max(0, t - .3), 1)
    c.fillStyle = C.brown; rr(lerp(-w - 40, x, rod), y - 14, w, 26, 13); c.fill()
    if (!blank) {
      const m = (s, size, wt, yy, d, col) => { size = fit(s, size, wt, 500); font(size, wt); words(s, x + w / 2 - c.measureText(s).width / 2, y + yy, size, wt, col, t - d) }
      m(T.location.small, 36, 600, 76, .5, C.cream2); m(T.location.big, 112, 700, 196, .58, C.cream); m(T.location.sub, 38, 600, 266, .7, C.cream2)
    }
    c.restore()
  } },

  // Transitions: the screen is fully covered at `cover`; put the cut there.
  '07_transition-pour': { dur: 1.2, cover: .6, draw(t) {
    [[C.leaf, 0], [C.sage, .07], [C.forest, .14]].forEach(([col, d]) => {
      const a = inOut((t - d) / .5), b = inOut((t - .62 - (.14 - d)) / .44)
      const yT = lerp(H + 120, -120, a), yB = lerp(H + 120, -120, b)
      if (a <= 0 || b >= 1) return
      c.fillStyle = col; c.beginPath()
      for (let i = 0; i <= 40; i++) c.lineTo(i / 40 * W, yT + 60 * Math.sin(i / 40 * 6.5 + t * 8 + d * 20))
      for (let i = 40; i >= 0; i--) c.lineTo(i / 40 * W, yB + 60 * Math.sin(i / 40 * 6.5 + t * 8 + d * 20))
      c.fill()
    })
  } },
  '08_transition-noren': { dur: 1.5, cover: .72, draw(t) {
    const n = 5, fw = W / n
    for (let i = 0; i < n; i++) {
      const a = out3((t - i * .045) / .45), b = inOut((t - .82 - i * .05) / .45), hh = (H + 60) * a * (1 - b), s = 26 * Math.sin(t * 9 - i) * (1 - cl(a)) + 30 * Math.sin(Math.PI * b)
      if (hh <= 0) continue
      c.fillStyle = i % 2 ? C.cream2 : C.cream; c.beginPath(); c.moveTo(i * fw - 1, -2); c.lineTo((i + 1) * fw + 1, -2); c.lineTo((i + 1) * fw + 1 + s, hh); c.lineTo(i * fw - 1 + s, hh); c.fill()
    }
    const k = spring(t - .38, 2.2, .7) * (1 - in3((t - .78) / .16)); if (k > .01) piece('bunny', W / 2, 900, 1.9 * k, C.logo)
  } },

  '09_end-card': { dur: 5, opaque: true, draw(t) {
    c.fillStyle = C.cream2; c.fillRect(0, 0, W, H)
    const s = 1.08, k = spring(t - 1.5, 1.2, .72), w = 960, im = img.duo, h = w * im.height / im.width
    c.drawImage(feather(im), (W - w) / 2, lerp(H + 60, 1060, k), w, h) // its background is Cream 200; the edges fade into the card
    logoBuild(t * 1.25, (W - 398 * s) / 2 - 5, 210, s)
    const mid = (str, size, wt, y, d, col) => { font(size, wt); words(str, W / 2 - c.measureText(str).width / 2, y, size, wt, col, t - d) }
    mid(T.end.en, 104, 700, 880, 1.9, C.deep); mid(T.end.th, 60, 600, 980, 2.1, C.forest)
    const f = spring(t - 1.3, 1.2, .85), y = lerp(H + 60, 1660, f)
    c.fillStyle = C.forest; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 40; i++) c.lineTo(i / 40 * W, y + 22 * Math.sin(i / 40 * 6.3 + t * 1.4)); c.lineTo(W, H); c.fill()
    mid(T.end.foot, fit(T.end.foot, 46, 600, 900), 600, 1770, 2.3, C.cream)
  } },

  // Loops cleanly: first frame = last frame. Hibi hops once per loop.
  '10_corner-bug_loop': { dur: 4, draw(t) {
    const h = cl((t - 1.6) / .5), j = Math.sin(Math.PI * h) * 26
    c.fillStyle = C.cream; rr(X, 236, 236, 100, 50); c.fill()
    piece('bunny', X + 62, 284 - j, .3, C.logo); piece('hibi', X + 158, 266, .72, C.logo); piece('nichi', X + 158, 306, .5, C.logo)
  } },
}

// ---------- demo: the kit used on Hibi's own pictures ----------
function photo(im, t, d, { z0 = 1.02, z1 = 1.12, fx = .5, fy = .5 } = {}) {
  const s = Math.max(W / im.width, H / im.height) * z0 * (z1 / z0) ** (t / d), w = im.width * s, h = im.height * s
  c.drawImage(im, (W - w) * fx, (H - h) * fy, w, h)
}
function drink(im, t, d) {
  const s = 1330 * (1 + .05 * t / d), y = 850 - s / 2
  c.save(); c.filter = 'blur(40px)' // extend the picture with its own top and bottom rows
  c.drawImage(im, 0, 0, im.width, 8, -100, -100, W + 200, y + 220); c.drawImage(im, 0, im.height - 8, im.width, 8, -100, y + s - 120, W + 200, H)
  c.restore(); c.drawImage(feather(im), (W - s) / 2, y, s, s)
}
const use = (k, t, at, until = 1e9, o = { end: false }) => { const q = t - at; if (q >= 0 && q < CLIPS[k].dur && t < until) CLIPS[k].draw(q, o) }
const CUT = [3, 7.5, 12, 15] // on the beat of the demo music (80 bpm)
CLIPS.demo = { dur: 19.5, opaque: true, demo: true, draw(t) {
  if (t < 3) photo(img.bar, t, 3, { fy: .75, fx: .25 })
  else if (t < 7.5) photo(img.wide, t - 3, 4.5, { z0: 1.1, z1: 1.02, fx: .12 + (t - 3) * .035 })
  else if (t < 12) drink(img.velvet, t - 7.5, 4.5)
  else if (t < 15) photo(img.bar2, t - 12, 3, { z0: 1.1, z1: 1.02, fx: .2 })
  else CLIPS['09_end-card'].draw(t - 14.85)
  if (t < 12) use('10_corner-bug_loop', t % 4, 0)
  use('02_hook-title', t, 0, 3); use('05_tip-card', t, 3.2, 7.5)
  use('04_callout', t, 8.4, 12, {}); use('03_menu-tag', t, 8, 12); use('06_location-noren', t, 12.2, 15)
  CUT.forEach((cut, i) => { const k = i % 2 ? '08_transition-noren' : '07_transition-pour'; use(k, t, cut - CLIPS[k].cover) })
} }

const load = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { img[k] = i; r() }; i.onerror = r; i.src = src })
window.ready = Promise.all([load('capy', 'assets/capy_peek.webp'), load('duo', 'assets/duo.webp'), load('velvet', 'assets/d_velvet.webp'), load('bar', 'assets/photos/bar.jpg'), load('wide', 'assets/photos/wide.jpg'), load('bar2', 'assets/photos/bar2.jpg'), ...[400, 600, 700].map(w => document.fonts.load(`${w} 40px Hibi`, 'มัทฉะ Hibi'))])
window.list = Object.entries(CLIPS).map(([name, v]) => ({ name, dur: v.dur, opaque: !!v.opaque, blank: !!v.blank, demo: !!v.demo }))
window.paint = (name, t, o = {}) => {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.save()
  if (o.bg) { c.fillStyle = o.bg; c.fillRect(0, 0, W, H) }
  CLIPS[name].draw(t, o); c.restore()
}
window.grab = async (name, t, o) => { paint(name, t, o); const b = await new Promise(r => cv.toBlob(r, 'image/png')); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
// open index.html?clip=02_hook-title to preview in a browser
const q = new URLSearchParams(location.search).get('clip')
if (q) ready.then(() => { const t0 = performance.now(), f = () => { paint(q, (performance.now() - t0) / 1000 % CLIPS[q].dur); requestAnimationFrame(f) }; f() })
