'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BRUSHES,
  FREE_COLOR_ID,
  FREE_SHAPE_ID,
  MAX_NAME_LENGTH,
  PEN_COLORS,
  WALL_COLORS,
  WALL_SHAPES,
  type BrushId,
  type WallShape,
} from '@/lib/wall/shapes'

type Stroke = { brush: BrushId; color: string; size: number; points: [number, number][] }
type Step = 'shape' | 'draw' | 'sent'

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

function ShapeIcon({ shape, fill }: { shape: WallShape; fill: string }) {
  return (
    <svg viewBox="0 0 100 100" className="h-14 w-14">
      <path d={shape.path} fill={fill} />
    </svg>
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
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef<Stroke | null>(null)
  const pointerRef = useRef<number | null>(null)
  const isFree = shape === null
  const baseColor = isFree ? null : WALL_COLORS.find((c) => c.id === colorId)!.hex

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
    return [
      ((e.clientX - rect.left) / rect.width) * 100,
      ((e.clientY - rect.top) / rect.height) * 100,
    ]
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

  async function send() {
    const hasInk = strokes.some((s) => s.brush !== 'eraser')
    if (isFree && !hasInk) {
      setError('วาดอะไรสักหน่อยก่อนส่งนะคะ ✏️')
      return
    }
    setSending(true)
    setError(null)
    try {
      let out = document.createElement('canvas')
      out.width = out.height = EXPORT_SIZE
      paint(out.getContext('2d')!, EXPORT_SIZE, shape, baseColor, strokes)
      if (isFree) out = withStickerOutline(out)
      const res = await fetch('/api/wall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shape: shape ? shape.id : FREE_SHAPE_ID,
          color: shape ? colorId : FREE_COLOR_ID,
          image: out.toDataURL('image/png'),
          name,
        }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setStep('sent')
    } catch {
      setError('ส่งไม่สำเร็จ ลองอีกครั้งนะคะ')
    } finally {
      setSending(false)
    }
  }

  function restart() {
    setStrokes([])
    setName('')
    setStep('shape')
  }

  const reward = process.env.NEXT_PUBLIC_WALL_REWARD

  return (
    <main className="min-h-[100dvh] bg-[#0f3d24] text-[#fef7cd] select-none">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 py-5">
        <header className="mb-4 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-[#4ade80]">Hibi Green Tea</p>
          <h1 className="mt-1 text-2xl font-bold">Wish Wall</h1>
          <p className="mt-1 text-sm text-[#fef7cd]/80">วาดความสุขของคุณ แล้วส่งขึ้นผนังในร้าน</p>
        </header>

        {step === 'shape' && (
          <section className="flex flex-1 flex-col">
            <button
              onClick={() => start(null)}
              className="mb-4 flex items-center gap-4 rounded-2xl border-2 border-dashed border-[#4ade80] bg-white/5 px-5 py-4 text-left transition active:scale-95"
            >
              <span className="text-4xl">✍️</span>
              <span>
                <span className="block text-lg font-bold">วาดเอง</span>
                <span className="text-sm text-[#fef7cd]/75">ใช้นิ้ววาดอะไรก็ได้บนกระดาษเปล่า</span>
              </span>
            </button>
            <h2 className="mb-3 text-center font-semibold">หรือเลือกรูปทรงแล้วแต่งลาย</h2>
            <div className="grid grid-cols-4 gap-2">
              {WALL_SHAPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => start(s)}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-white/10 py-3 transition active:scale-95"
                >
                  <ShapeIcon shape={s} fill="#4ade80" />
                  <span className="text-xs">{s.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 'draw' && (
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep('shape')} className="text-sm text-[#4ade80]">
                ‹ เปลี่ยนแบบ
              </button>
              <span className="text-sm">{shape ? `แต่ง${shape.label}` : 'วาดเอง'}</span>
            </div>

            {!isFree && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#fef7cd]/70">สีพื้น</span>
                {WALL_COLORS.map((c) => (
                  <button
                    key={c.id}
                    aria-label={c.label}
                    onClick={() => setColorId(c.id)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      c.id === colorId ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ background: c.hex }}
                  />
                ))}
              </div>
            )}

            <div
              className={`rounded-3xl p-2 ${
                isFree
                  ? 'bg-[#14532d] bg-[radial-gradient(rgba(254,247,205,.12)_1px,transparent_1px)] [background-size:16px_16px]'
                  : 'bg-[#14532d]'
              }`}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="mx-auto block aspect-square w-full max-w-[50dvh] touch-none"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              />
            </div>

            {/* brushes */}
            <div className="grid grid-cols-7 gap-1">
              {BRUSHES.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setBrush(b.id)}
                  className={`flex flex-col items-center rounded-xl py-1.5 ${
                    b.id === brush ? 'bg-[#4ade80] text-[#0f3d24]' : 'bg-white/10'
                  }`}
                >
                  <span className="h-5 text-base leading-5">{b.icon}</span>
                  <span className="text-[10px]">{b.label}</span>
                </button>
              ))}
            </div>

            {/* colors + size */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c}
                    aria-label={`สี ${c}`}
                    onClick={() => {
                      setPen(c)
                      if (brush === 'eraser') setBrush('pen')
                    }}
                    className={`h-6 w-6 shrink-0 rounded-full border-2 ${
                      c === pen && brush !== 'eraser' ? 'scale-110 border-[#4ade80]' : 'border-white/30'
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
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      s === penSize ? 'bg-white/25' : 'bg-white/10'
                    }`}
                  >
                    <span className="rounded-full bg-white" style={{ width: s / 1.5, height: s / 1.5 }} />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 text-sm">
              <button
                onClick={() => setStrokes((p) => p.slice(0, -1))}
                disabled={!strokes.length}
                className="flex-1 rounded-xl bg-white/10 py-2 disabled:opacity-40"
              >
                ↶ ย้อนกลับ
              </button>
              <button
                onClick={() => setStrokes([])}
                disabled={!strokes.length}
                className="flex-1 rounded-xl bg-white/10 py-2 disabled:opacity-40"
              >
                ล้างทั้งหมด
              </button>
            </div>

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              placeholder="ชื่อเล่นหรือคำอวยพรสั้น ๆ (ไม่บังคับ)"
              className="rounded-xl bg-white/10 px-4 py-3 text-[#fef7cd] outline-none placeholder:text-[#fef7cd]/50 focus:ring-2 focus:ring-[#4ade80]"
            />

            {error && <p className="text-center text-sm text-red-300">{error}</p>}

            <button
              onClick={send}
              disabled={sending}
              className="mt-auto rounded-2xl bg-[#4ade80] py-4 text-lg font-bold text-[#0f3d24] transition active:scale-95 disabled:opacity-60"
            >
              {sending ? 'กำลังส่ง…' : 'ส่งขึ้นผนัง ✨'}
            </button>
          </section>
        )}

        {step === 'sent' && (
          <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <div className="animate-bounce text-6xl">
              {shape ? <ShapeIcon shape={shape} fill={baseColor!} /> : '🎨'}
            </div>
            <h2 className="text-2xl font-bold">ส่งแล้ว!</h2>
            <p className="text-[#fef7cd]/85">มองหาภาพของคุณบนจอในร้านได้เลย</p>
            {reward && (
              <div className="w-full rounded-2xl border-2 border-dashed border-[#fbbf24] bg-[#fbbf24]/10 p-4">
                <p className="text-sm text-[#fbbf24]">ของขวัญจาก Hibi</p>
                <p className="mt-1 font-semibold">{reward}</p>
              </div>
            )}
            <button onClick={restart} className="rounded-2xl bg-white/10 px-6 py-3 text-sm">
              วาดอีกชิ้น
            </button>
          </section>
        )}
      </div>
    </main>
  )
}
