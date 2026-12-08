'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { displayFont, thaiFont } from '@/lib/wall/fonts'
import {
  BRUSHES,
  FREE_COLOR_ID,
  FREE_SHAPE_ID,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  PEN_COLORS,
  WALL_COLORS,
  WALL_SHAPES,
  type BrushId,
  type WallShape,
} from '@/lib/wall/shapes'

type Stroke = { brush: BrushId; color: string; size: number; points: [number, number][] }
type Step = 'shape' | 'draw' | 'sent'
type SendResult = { status: 'scheduled' | 'pending'; showsInSeconds: number | null; cooldownSeconds: number }

const CANVAS_SIZE = 600 // internal drawing resolution
const EXPORT_SIZE = 360 // size of the PNG sent to the wall
const PEN_SIZES = [6, 14]

// Stamps for the pattern brushes, in a -1..1 box
const STAMPS: Record<string, Path2D | null> = { star: null, heart: null, leaf: null }
function stamp(id: 'star' | 'heart' | 'leaf') {
  if (!STAMPS[id]) {
    if (id === 'star') {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 0.45 : 1
        const a = (Math.PI / 5) * i - Math.PI / 2
        return `${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`
      })
      STAMPS.star = new Path2D(`M${pts.join(' L')} Z`)
    } else if (id === 'heart') {
      STAMPS.heart = new Path2D('M0 0.9 C-1.3 0 -0.9 -1.1 0 -0.4 C0.9 -1.1 1.3 0 0 0.9 Z')
    } else {
      STAMPS.leaf = new Path2D(
        'M0 -1 C0.75 -0.5 0.75 0.5 0 1 C-0.75 0.5 -0.75 -0.5 0 -1 Z M0 -0.7 L0 0.8'
      )
    }
  }
  return STAMPS[id]!
}

// Points spaced evenly along a finger path
function spacedPoints(points: [number, number][], spacing: number) {
  const out: [number, number][] = [points[0]]
  let carry = 0
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    const len = Math.hypot(x1 - x0, y1 - y0)
    let d = spacing - carry
    while (d <= len) {
      const t = d / len
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t])
      d += spacing
    }
    carry = len - (d - spacing)
  }
  return out
}

// Draws one stroke in the 0..100 coordinate space.
// baseColor is the shape's color (template mode) or null (draw-your-own mode).
function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, baseColor: string | null) {
  const lw = (s.size / CANVAS_SIZE) * 100
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (s.brush === 'pen' || s.brush === 'eraser') {
    if (s.brush === 'eraser') {
      if (baseColor) ctx.strokeStyle = baseColor
      else ctx.globalCompositeOperation = 'destination-out'
      ctx.lineWidth = lw * 2.5
    } else {
      ctx.strokeStyle = s.color
      ctx.lineWidth = lw
    }
    if (s.brush === 'eraser' && !baseColor) ctx.strokeStyle = '#000'
    ctx.beginPath()
    s.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.01, s.points[0][1])
    ctx.stroke()
    ctx.restore()
    return
  }

  ctx.fillStyle = s.color
  ctx.strokeStyle = s.color
  if (s.brush === 'dots') {
    const r = lw * 0.75
    for (const [x, y] of spacedPoints(s.points, r * 3.2)) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    const r = lw * 1.8 + 1.2
    spacedPoints(s.points, r * 2.6).forEach(([x, y], i) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(((i * 137.5) % 360) * (Math.PI / 180) * 0.25)
      ctx.scale(r, r)
      if (s.brush === 'snow') {
        ctx.lineWidth = 0.22
        ctx.beginPath()
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI / 3) * k
          ctx.moveTo(-Math.cos(a), -Math.sin(a))
          ctx.lineTo(Math.cos(a), Math.sin(a))
        }
        ctx.stroke()
      } else if (s.brush === 'leaf') {
        ctx.fill(stamp('leaf'))
      } else {
        ctx.fill(stamp(s.brush as 'star' | 'heart'))
      }
      ctx.restore()
    })
  }
  ctx.restore()
}

function paint(
  ctx: CanvasRenderingContext2D,
  size: number,
  shape: WallShape | null,
  baseColor: string | null,
  strokes: Stroke[]
) {
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(size / 100, size / 100)
  if (shape && baseColor) {
    const path = new Path2D(shape.path)
    ctx.clip(path)
    ctx.fillStyle = baseColor
    ctx.fill(path)
  }
  for (const s of strokes) drawStroke(ctx, s, shape ? baseColor : null)
  ctx.restore()
}

// White "sticker" border around a free drawing so it stands out on the wall
function withStickerOutline(src: HTMLCanvasElement) {
  const out = document.createElement('canvas')
  out.width = src.width
  out.height = src.height
  const ctx = out.getContext('2d')!
  const r = Math.round(src.width / 70)
  for (let a = 0; a < 360; a += 20) {
    const rad = (a * Math.PI) / 180
    ctx.drawImage(src, Math.cos(rad) * r, Math.sin(rad) * r)
  }
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#fef7cd'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(src, 0, 0)
  return out
}

function ShapeIcon({ shape, fill, className = 'h-14 w-14' }: { shape: WallShape; fill: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className}>
      <path d={shape.path} fill={fill} />
    </svg>
  )
}

// A random id kept on this phone, so the server can space out sends per device
function deviceId() {
  const KEY = 'hibi-wall-device'
  try {
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

const COOLDOWN_KEY = 'hibi-wall-next-send'

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2) {
  // Thai has no spaces between words, so break by characters when needed
  const lines: string[] = []
  let line = ''
  for (const ch of Array.from(text)) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line)
      line = ch
    } else line += ch
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'
  }
  return lines
}

// 1080 x 1920 story image: the Higgsfield frame, the drawing in the card, and the text band
async function makeStoryImage(drawing: HTMLCanvasElement, name: string, message: string) {
  const W = 1080
  const H = 1920
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const frame = await loadImage('/wall/story-frame.webp')
  ctx.drawImage(frame, 0, 0, W, H)

  // the card's inner area is about x 150-925, y 420-1195 in the frame
  const box = 700
  const cx = 537
  const cy = 808
  // a soft green "night" behind the drawing, like the wall
  ctx.save()
  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, box * 0.62)
  g.addColorStop(0, '#24603d')
  g.addColorStop(1, '#123524')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(cx - box / 2 - 20, cy - box / 2 - 20, box + 40, box + 40, 48)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.35)'
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 14
  ctx.drawImage(drawing, cx - box / 2 + 40, cy - box / 2 + 40, box - 80, box - 80)
  ctx.restore()

  const thai = thaiFont.style.fontFamily
  const display = displayFont.style.fontFamily
  await Promise.all([
    document.fonts.load(`700 60px ${display}`),
    document.fonts.load(`italic 700 60px ${display}`),
    document.fonts.load(`600 48px ${thai}`),
  ]).catch(() => undefined)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const gold = ctx.createLinearGradient(0, 1270, 0, 1340)
  gold.addColorStop(0, '#fff3c4')
  gold.addColorStop(1, '#d4a23c')
  ctx.fillStyle = gold
  ctx.font = `italic 700 74px ${display}`
  ctx.fillText('Christmas Wish Wall', W / 2, 1305)

  let y = 1390
  ctx.fillStyle = '#fdf6e3'
  if (message) {
    ctx.font = `700 46px ${thai}`
    for (const l of wrapText(ctx, `“${message}”`, 880)) {
      ctx.fillText(l, W / 2, y)
      y += 58
    }
    if (name) {
      ctx.fillStyle = '#f2cf74'
      ctx.font = `600 36px ${thai}`
      ctx.fillText(`จาก ${name}`, W / 2, y)
      y += 52
    }
  } else {
    ctx.font = `600 46px ${thai}`
    ctx.fillText(name ? `จาก ${name}` : 'คำอวยพรของฉันขึ้นจอแล้ว ✨', W / 2, y)
    y += 58
  }

  const tag = process.env.NEXT_PUBLIC_WALL_HASHTAG || '#HibiWishWall'
  ctx.fillStyle = 'rgba(242,207,116,.9)'
  ctx.font = `500 32px ${thai}`
  ctx.fillText(`Hibi Green Tea  ·  ${tag}`, W / 2, y + 10)

  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png')
  )
}

export default function DrawPage() {
  const [step, setStep] = useState<Step>('shape')
  const [shape, setShape] = useState<WallShape | null>(WALL_SHAPES[0]) // null = draw your own
  const [colorId, setColorId] = useState(WALL_COLORS[0].id)
  const [brush, setBrush] = useState<BrushId>('pen')
  const [pen, setPen] = useState(PEN_COLORS[0])
  const [penSize, setPenSize] = useState(PEN_SIZES[0])
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SendResult | null>(null)
  const [preview, setPreview] = useState<string | null>(null) // the sent drawing, for the thank-you screen
  const [nextSendAt, setNextSendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [sentAt, setSentAt] = useState(0)
  const [sentMessage, setSentMessage] = useState('')
  const [story, setStory] = useState<{ url: string; blob: Blob } | null>(null)
  const [sharing, setSharing] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef<Stroke | null>(null)
  const pointerRef = useRef<number | null>(null)
  const exportRef = useRef<HTMLCanvasElement | null>(null)
  const isFree = shape === null
  const baseColor = isFree ? null : WALL_COLORS.find((c) => c.id === colorId)!.hex

  // remember the cooldown across reloads
  useEffect(() => {
    const saved = Number(localStorage.getItem(COOLDOWN_KEY) || 0)
    if (saved > Date.now()) setNextSendAt(saved)
  }, [])
  useEffect(() => {
    if (nextSendAt <= now && !(result?.showsInSeconds && step === 'sent')) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [nextSendAt, now, result, step])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const all = drawingRef.current ? [...strokes, drawingRef.current] : strokes
    paint(canvas.getContext('2d')!, CANVAS_SIZE, shape, baseColor, all)
  }, [strokes, shape, baseColor])

  useEffect(() => {
    if (step === 'draw') redraw()
  }, [step, redraw])

  function toCoords(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const rect = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - rect.left) / rect.width) * 100, ((e.clientY - rect.top) / rect.height) * 100]
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (pointerRef.current !== null) return // one finger at a time
    pointerRef.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = { brush, color: pen, size: penSize, points: [toCoords(e)] }
    redraw()
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || e.pointerId !== pointerRef.current) return
    drawingRef.current.points.push(toCoords(e))
    redraw()
  }
  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointerRef.current) return
    pointerRef.current = null
    const done = drawingRef.current
    drawingRef.current = null
    if (done) setStrokes((prev) => [...prev, done])
  }

  function start(next: WallShape | null) {
    setShape(next)
    setStrokes([])
    setBrush('pen')
    setStep('draw')
  }

  function startCooldown(seconds: number) {
    const at = Date.now() + seconds * 1000
    setNextSendAt(at)
    setNow(Date.now())
    try {
      localStorage.setItem(COOLDOWN_KEY, String(at))
    } catch {}
  }

  const waitSeconds = Math.max(0, Math.ceil((nextSendAt - now) / 1000))

  async function send() {
    const hasInk = strokes.some((s) => s.brush !== 'eraser')
    if (isFree && !hasInk) {
      setError('วาดอะไรสักหน่อยก่อนส่งนะคะ ✏️')
      return
    }
    if (waitSeconds > 0) {
      setError(`ส่งได้อีกครั้งใน ${waitSeconds} วินาทีนะคะ`)
      return
    }
    setSending(true)
    setError(null)
    try {
      let out = document.createElement('canvas')
      out.width = out.height = EXPORT_SIZE
      paint(out.getContext('2d')!, EXPORT_SIZE, shape, baseColor, strokes)
      if (isFree) out = withStickerOutline(out)
      // a bigger copy for the story image
      let big = document.createElement('canvas')
      big.width = big.height = 720
      paint(big.getContext('2d')!, 720, shape, baseColor, strokes)
      if (isFree) big = withStickerOutline(big)
      exportRef.current = big

      const res = await fetch('/api/wall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wall-device': deviceId() },
        body: JSON.stringify({
          shape: shape ? shape.id : FREE_SHAPE_ID,
          color: shape ? colorId : FREE_COLOR_ID,
          image: out.toDataURL('image/png'),
          name,
          message,
        }),
      })
      if (res.status === 429) {
        const data = await res.json().catch(() => ({}))
        const wait = Number(data.retryAfter) || 30
        startCooldown(wait)
        setError(`ส่งถี่ไปนิดนึง รออีก ${wait} วินาทีแล้วส่งใหม่นะคะ`)
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as SendResult
      setResult(data)
      setPreview(out.toDataURL('image/png'))
      setSentMessage(message.replace(/\s+/g, ' ').trim())
      setSentAt(Date.now())
      setStory(null)
      if (data.cooldownSeconds) startCooldown(data.cooldownSeconds)
      setStep('sent')
    } catch {
      setError('ส่งไม่สำเร็จ ลองอีกครั้งนะคะ')
    } finally {
      setSending(false)
    }
  }

  async function shareStory() {
    if (!exportRef.current) return
    setSharing(true)
    try {
      let s = story
      if (!s) {
        const blob = await makeStoryImage(exportRef.current, name.trim(), message.replace(/\s+/g, ' ').trim())
        s = { blob, url: URL.createObjectURL(blob) }
        setStory(s)
      }
      const file = new File([s.blob], 'hibi-wish-wall.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Hibi Christmas Wish Wall' }).catch(() => undefined)
      }
      // otherwise the preview sheet stays open so the guest can save it
    } catch {
      setError('สร้างรูปไม่สำเร็จ ลองอีกครั้งนะคะ')
    } finally {
      setSharing(false)
    }
  }

  function restart() {
    setStrokes([])
    setName('')
    setMessage('')
    setError(null)
    setStory(null)
    setStep('shape')
  }

  const reward = process.env.NEXT_PUBLIC_WALL_REWARD
  const showsIn = result?.showsInSeconds ? Math.max(0, result.showsInSeconds - Math.floor((now - sentAt) / 1000)) : 0

  const card = 'rounded-[28px] border border-[#e6d6ad] bg-[#fffaf0]/90 shadow-[0_10px_30px_-12px_rgba(60,45,10,.35)] backdrop-blur-sm'

  return (
    <main
      className="min-h-[100dvh] select-none bg-[#f7f1e3] text-[#1f3a2b]"
      style={{ background: "#f7f1e3 url('/wall/bg-phone.webp') center top / cover fixed" }}
    >
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-6 pt-6">
        <header className="mx-auto mb-4 rounded-[26px] bg-[#fffaf0]/85 px-6 py-3 text-center shadow-[0_8px_24px_-14px_rgba(60,45,10,.5)] backdrop-blur-sm">
          <p className="font-[family-name:var(--font-wall-display)] text-[11px] font-semibold uppercase tracking-[0.4em] text-[#b8862b]">
            ✦ Hibi Green Tea ✦
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-wall-display)] text-[29px] font-bold italic leading-none whitespace-nowrap">
            <span className="text-[#c8463d]">Christmas</span> <span className="text-[#2f6b45]">Wish Wall</span>
          </h1>
          <p className="mt-2 text-sm text-[#1f3a2b]/75">วาดความสุขของคุณ แล้วส่งขึ้นจอในร้าน 🎄</p>
        </header>

        {step === 'shape' && (
          <section className="flex flex-1 flex-col gap-4">
            <button onClick={() => start(null)} className={`${card} flex items-center gap-4 px-5 py-4 text-left transition active:scale-[.98]`}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#2f6b45] text-3xl shadow-inner">✍️</span>
              <span className="flex-1">
                <span className="block text-lg font-bold">วาดเองอิสระ</span>
                <span className="text-sm text-[#1f3a2b]/70">ใช้นิ้ววาดอะไรก็ได้บนกระดาษเปล่า</span>
              </span>
              <span className="text-2xl text-[#c9a24a]">›</span>
            </button>

            <div className={`${card} p-4`}>
              <h2 className="mb-3 text-center text-[15px] font-semibold">หรือเลือกรูปทรง แล้วแต่งลายด้วยนิ้ว</h2>
              <div className="grid grid-cols-4 gap-2">
                {WALL_SHAPES.map((s, i) => (
                  <button
                    key={s.id}
                    onClick={() => start(s)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-[#f3ead3] py-3 transition active:scale-95"
                  >
                    <ShapeIcon shape={s} fill={['#2f6b45', '#c8463d', '#c9a24a'][i % 3]} className="h-12 w-12 drop-shadow-sm" />
                    <span className="text-[11px] font-medium">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-center text-xs text-[#1f3a2b]/60">ภาพจะลอยขึ้นจอในร้านภายในไม่กี่วินาที ✨</p>
          </section>
        )}

        {step === 'draw' && (
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep('shape')} className="rounded-full bg-[#fffaf0]/80 px-3 py-1.5 text-sm font-medium text-[#2f6b45] shadow-sm">
                ‹ เปลี่ยนแบบ
              </button>
              <span className="rounded-full bg-[#2f6b45] px-3 py-1.5 text-sm font-medium text-[#fdf6e3]">
                {shape ? `แต่ง${shape.label}` : 'วาดเองอิสระ'}
              </span>
            </div>

            <div className={`${card} p-2.5`}>
              <div
                className="rounded-[20px] bg-[#174a2e] bg-[radial-gradient(rgba(242,207,116,.16)_1px,transparent_1px)] p-1 [background-size:16px_16px]"
                style={{ boxShadow: 'inset 0 0 0 2px rgba(217,179,90,.55)' }}
              >
                <canvas
                  ref={canvasRef}
                  width={CANVAS_SIZE}
                  height={CANVAS_SIZE}
                  className="mx-auto block aspect-square w-full max-w-[46dvh] touch-none"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
              </div>
              <p className="mt-1.5 text-center text-[11px] text-[#1f3a2b]/55">พื้นเขียวคือหน้าตาบนจอจริง</p>
            </div>

            <div className={`${card} flex flex-col gap-3 p-3`}>
              {!isFree && (
                <div className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-xs font-medium text-[#1f3a2b]/70">สีพื้น</span>
                  <div className="flex flex-1 justify-between">
                    {WALL_COLORS.map((c) => (
                      <button
                        key={c.id}
                        aria-label={c.label}
                        onClick={() => setColorId(c.id)}
                        className={`h-8 w-8 rounded-full shadow-sm ring-offset-2 ring-offset-[#fffaf0] transition ${
                          c.id === colorId ? 'scale-110 ring-2 ring-[#2f6b45]' : 'ring-1 ring-black/10'
                        }`}
                        style={{ background: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* brushes */}
              <div className="grid grid-cols-7 gap-1">
                {BRUSHES.map((b) => (
                  <button key={b.id} onClick={() => setBrush(b.id)} className="flex flex-col items-center gap-0.5">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-base transition ${
                        b.id === brush ? 'bg-[#2f6b45] text-[#fdf6e3] shadow-md' : 'bg-[#f3ead3] text-[#1f3a2b]'
                      }`}
                    >
                      {b.icon}
                    </span>
                    <span className={`text-[10px] ${b.id === brush ? 'font-bold text-[#2f6b45]' : 'text-[#1f3a2b]/70'}`}>{b.label}</span>
                  </button>
                ))}
              </div>

              {/* pen colors + size */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {PEN_COLORS.map((c) => (
                    <button
                      key={c}
                      aria-label={`สี ${c}`}
                      onClick={() => {
                        setPen(c)
                        if (brush === 'eraser') setBrush('pen')
                      }}
                      className={`h-7 w-7 shrink-0 rounded-full shadow-sm ring-offset-2 ring-offset-[#fffaf0] transition ${
                        c === pen && brush !== 'eraser' ? 'scale-110 ring-2 ring-[#2f6b45]' : 'ring-1 ring-black/15'
                      }`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <div className="flex gap-1">
                  {PEN_SIZES.map((s) => (
                    <button
                      key={s}
                      aria-label={s === PEN_SIZES[0] ? 'เล็ก' : 'ใหญ่'}
                      onClick={() => setPenSize(s)}
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${s === penSize ? 'bg-[#2f6b45]' : 'bg-[#f3ead3]'}`}
                    >
                      <span
                        className={`rounded-full ${s === penSize ? 'bg-[#fdf6e3]' : 'bg-[#1f3a2b]'}`}
                        style={{ width: s / 1.5, height: s / 1.5 }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 text-sm">
                <button
                  onClick={() => setStrokes((p) => p.slice(0, -1))}
                  disabled={!strokes.length}
                  className="flex-1 rounded-full border border-[#e6d6ad] bg-white/70 py-2 font-medium disabled:opacity-40"
                >
                  ↶ ย้อนกลับ
                </button>
                <button
                  onClick={() => setStrokes([])}
                  disabled={!strokes.length}
                  className="flex-1 rounded-full border border-[#e6d6ad] bg-white/70 py-2 font-medium disabled:opacity-40"
                >
                  🗑 ล้างทั้งหมด
                </button>
              </div>
            </div>

            {/* the guest's typed wish: shown under the drawing on the wall and on the story image */}
            <label className={`${card} block px-4 pb-2 pt-3`}>
              <span className="flex items-center justify-between text-sm font-semibold">
                <span>💌 พิมพ์คำอวยพรสั้น ๆ <span className="text-xs font-normal text-[#1f3a2b]/50">(ไม่เกิน 2 บรรทัด)</span></span>
                <span className={`text-xs font-normal ${Array.from(message).length >= MAX_MESSAGE_LENGTH ? 'text-[#c8463d]' : 'text-[#1f3a2b]/50'}`}>
                  {Array.from(message).length}/{MAX_MESSAGE_LENGTH}
                </span>
              </span>
              <textarea
                value={message}
                onChange={(e) => setMessage(Array.from(e.target.value.replace(/\n/g, ' ')).slice(0, MAX_MESSAGE_LENGTH).join(''))}
                rows={2}
                placeholder="เช่น ขอให้มีความสุขมาก ๆ 🎄"
                className="mt-1 w-full resize-none bg-transparent text-[16px] leading-snug text-[#1f3a2b] outline-none placeholder:text-[#1f3a2b]/40"
              />
            </label>

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              placeholder="👤 ชื่อเล่นของคุณ (ไม่บังคับ)"
              className="rounded-full border border-[#e6d6ad] bg-[#fffaf0] px-5 py-3 text-[#1f3a2b] shadow-sm outline-none placeholder:text-[#1f3a2b]/45 focus:ring-2 focus:ring-[#2f6b45]"
            />

            {error && <p className="rounded-2xl bg-[#c8463d]/10 px-3 py-2 text-center text-sm font-medium text-[#a8342c]">{error}</p>}

            <button
              onClick={send}
              disabled={sending || waitSeconds > 0}
              className="mt-auto rounded-full bg-gradient-to-b from-[#3d8256] to-[#2a5f3e] py-4 text-lg font-bold text-[#fdf6e3] shadow-[0_10px_24px_-8px_rgba(47,107,69,.8)] transition active:scale-[.98] disabled:opacity-60"
            >
              {sending ? 'กำลังส่ง…' : waitSeconds > 0 ? `ส่งได้อีกครั้งใน ${waitSeconds} วิ` : 'ส่งขึ้นจอ ✨'}
            </button>
          </section>
        )}

        {step === 'sent' && (
          <section className="flex flex-1 flex-col items-center gap-4 text-center">
            <div className={`${card} w-full p-5`}>
              <div className="mx-auto w-44 rounded-[22px] bg-[#174a2e] p-3" style={{ boxShadow: 'inset 0 0 0 2px rgba(217,179,90,.55)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {preview && <img src={preview} alt="ภาพที่คุณวาด" className="w-full animate-[bounce_2s_ease-in-out_infinite]" />}
              </div>
              {sentMessage && <p className="mt-3 text-base font-semibold text-[#1f3a2b]">“{sentMessage}”</p>}
              <h2 className="mt-3 text-2xl font-bold text-[#2f6b45]">ส่งแล้ว! 🎉</h2>
              {result?.status === 'pending' ? (
                <p className="mt-1 text-[#1f3a2b]/80">พนักงานกำลังตรวจภาพ แล้วจะขึ้นจอในร้านเร็ว ๆ นี้</p>
              ) : showsIn > 0 ? (
                <p className="mt-1 text-[#1f3a2b]/80">
                  ภาพของคุณจะขึ้นจอในอีก <b className="text-[#c8463d]">{showsIn}</b> วินาที มองที่จอได้เลย
                </p>
              ) : (
                <p className="mt-1 text-[#1f3a2b]/80">ภาพของคุณขึ้นจอแล้ว มองหาบนจอในร้านได้เลย ✨</p>
              )}
            </div>

            <button
              onClick={shareStory}
              disabled={sharing}
              className="w-full rounded-full bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] py-3.5 text-base font-bold text-white shadow-lg transition active:scale-[.98] disabled:opacity-60"
            >
              {sharing ? 'กำลังสร้างรูป…' : '📸 แชร์ลง IG Story'}
            </button>
            <p className="-mt-2 text-xs text-[#1f3a2b]/60">
              แท็ก {process.env.NEXT_PUBLIC_WALL_HASHTAG || '#HibiWishWall'} ให้เราเห็นด้วยนะ 💚
            </p>

            {reward && (
              <div className="w-full rounded-[22px] border-2 border-dashed border-[#c9a24a] bg-[#fffaf0]/90 p-4">
                <p className="text-sm font-semibold text-[#b8862b]">🎁 ของขวัญจาก Hibi</p>
                <p className="mt-1 font-semibold">{reward}</p>
              </div>
            )}

            <button
              onClick={restart}
              className="rounded-full border border-[#e6d6ad] bg-[#fffaf0]/90 px-6 py-3 text-sm font-medium shadow-sm"
            >
              {waitSeconds > 0 ? `วาดอีกชิ้น (ส่งได้ใน ${waitSeconds} วิ)` : 'วาดอีกชิ้น'}
            </button>
          </section>
        )}
      </div>

      {/* story preview: long-press to save when the phone cannot share files */}
      {story && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/80 p-5" onClick={() => setStory(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={story.url} alt="รูปสำหรับ IG Story" className="max-h-[72dvh] rounded-2xl shadow-2xl" onClick={(e) => e.stopPropagation()} />
          <p className="text-center text-sm text-white/85">กดค้างที่รูปเพื่อบันทึก แล้วโพสต์ลง IG Story ได้เลย</p>
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            <a href={story.url} download="hibi-wish-wall.png" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#1f3a2b]">
              ⬇ บันทึกรูป
            </a>
            <button onClick={() => setStory(null)} className="rounded-full bg-white/20 px-5 py-2.5 text-sm text-white">
              ปิด
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
