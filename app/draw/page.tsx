'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MAX_NAME_LENGTH,
  PEN_COLORS,
  WALL_COLORS,
  WALL_SHAPES,
  type WallShape,
} from '@/lib/wall/shapes'

type Stroke = { color: string; size: number; points: [number, number][] }
type Step = 'shape' | 'draw' | 'sent'

const CANVAS_SIZE = 600 // internal drawing resolution
const EXPORT_SIZE = 360 // size of the PNG sent to the wall
const PEN_SIZES = [6, 14]

function ShapeIcon({ shape, fill }: { shape: WallShape; fill: string }) {
  return (
    <svg viewBox="0 0 100 100" className="h-16 w-16">
      <path d={shape.path} fill={fill} />
    </svg>
  )
}

function paint(
  ctx: CanvasRenderingContext2D,
  size: number,
  shape: WallShape,
  baseColor: string,
  strokes: Stroke[]
) {
  const scale = size / 100
  const path = new Path2D(shape.path)
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(scale, scale)
  ctx.clip(path)
  ctx.fillStyle = baseColor
  ctx.fill(path)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of strokes) {
    ctx.strokeStyle = s.color
    ctx.lineWidth = (s.size / CANVAS_SIZE) * 100
    ctx.beginPath()
    s.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.01, s.points[0][1])
    ctx.stroke()
  }
  ctx.restore()
}

export default function DrawPage() {
  const [step, setStep] = useState<Step>('shape')
  const [shape, setShape] = useState<WallShape>(WALL_SHAPES[0])
  const [colorId, setColorId] = useState(WALL_COLORS[0].id)
  const [pen, setPen] = useState(PEN_COLORS[0])
  const [penSize, setPenSize] = useState(PEN_SIZES[0])
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef<Stroke | null>(null)
  const baseColor = WALL_COLORS.find((c) => c.id === colorId)!.hex

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const all = drawingRef.current ? [...strokes, drawingRef.current] : strokes
    paint(canvas.getContext('2d')!, CANVAS_SIZE, shape, baseColor, all)
  }, [strokes, shape, baseColor])

  useEffect(() => {
    if (step === 'draw') redraw()
  }, [step, redraw])

  function toShapeCoords(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const rect = e.currentTarget.getBoundingClientRect()
    return [
      ((e.clientX - rect.left) / rect.width) * 100,
      ((e.clientY - rect.top) / rect.height) * 100,
    ]
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawingRef.current = { color: pen, size: penSize, points: [toShapeCoords(e)] }
    redraw()
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return
    drawingRef.current.points.push(toShapeCoords(e))
    redraw()
  }
  function onPointerUp() {
    const done = drawingRef.current
    drawingRef.current = null
    if (done) setStrokes((prev) => [...prev, done])
  }

  async function send() {
    setSending(true)
    setError(null)
    try {
      const out = document.createElement('canvas')
      out.width = out.height = EXPORT_SIZE
      paint(out.getContext('2d')!, EXPORT_SIZE, shape, baseColor, strokes)
      const res = await fetch('/api/wall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shape: shape.id,
          color: colorId,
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
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 py-6">
        <header className="mb-5 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-[#4ade80]">Hibi Green Tea</p>
          <h1 className="mt-1 text-2xl font-bold">Wish Wall</h1>
          <p className="mt-1 text-sm text-[#fef7cd]/80">วาดความสุขของคุณ แล้วส่งขึ้นผนังในร้าน</p>
        </header>

        {step === 'shape' && (
          <section className="flex flex-1 flex-col">
            <h2 className="mb-3 text-center font-semibold">1. เลือกรูปทรง</h2>
            <div className="grid grid-cols-2 gap-3">
              {WALL_SHAPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setShape(s)
                    setStrokes([])
                    setStep('draw')
                  }}
                  className="flex flex-col items-center gap-2 rounded-2xl bg-white/10 py-4 transition active:scale-95"
                >
                  <ShapeIcon shape={s} fill="#4ade80" />
                  <span className="text-sm">{s.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 'draw' && (
          <section className="flex flex-1 flex-col gap-4">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep('shape')} className="text-sm text-[#4ade80]">
                ‹ เปลี่ยนรูปทรง
              </button>
              <span className="text-sm">2. ตกแต่ง{shape.label}</span>
            </div>

            <div>
              <p className="mb-2 text-xs text-[#fef7cd]/70">สีพื้น</p>
              <div className="flex gap-3">
                {WALL_COLORS.map((c) => (
                  <button
                    key={c.id}
                    aria-label={c.label}
                    onClick={() => setColorId(c.id)}
                    className={`h-9 w-9 rounded-full border-2 ${
                      c.id === colorId ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ background: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-[#14532d] p-3 shadow-inner">
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="aspect-square w-full touch-none"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-2">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c}
                    aria-label={`ปากกาสี ${c}`}
                    onClick={() => setPen(c)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      c === pen ? 'border-[#4ade80] scale-110' : 'border-white/30'
                    }`}
                    style={{ background: c }}
                  />
                ))}
              </div>
              <div className="flex gap-1">
                {PEN_SIZES.map((s) => (
                  <button
                    key={s}
                    aria-label={s === PEN_SIZES[0] ? 'เส้นเล็ก' : 'เส้นใหญ่'}
                    onClick={() => setPenSize(s)}
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      s === penSize ? 'bg-white/25' : 'bg-white/10'
                    }`}
                  >
                    <span
                      className="rounded-full bg-white"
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
                className="flex-1 rounded-xl bg-white/10 py-2 disabled:opacity-40"
              >
                ย้อนกลับ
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
              className="rounded-xl bg-white/10 px-4 py-3 text-[#fef7cd] placeholder:text-[#fef7cd]/50 outline-none focus:ring-2 focus:ring-[#4ade80]"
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
            <div className="animate-bounce">
              <ShapeIcon shape={shape} fill={baseColor} />
            </div>
            <h2 className="text-2xl font-bold">ส่งแล้ว!</h2>
            <p className="text-[#fef7cd]/85">มองหาภาพของคุณบนจอในร้านได้เลย</p>
            {reward && (
              <div className="w-full rounded-2xl border-2 border-dashed border-[#fbbf24] bg-[#fbbf24]/10 p-4">
                <p className="text-sm text-[#fbbf24]">ของขวัญจาก Hibi</p>
                <p className="mt-1 font-semibold">{reward}</p>
              </div>
            )}
            <button
              onClick={restart}
              className="rounded-2xl bg-white/10 px-6 py-3 text-sm"
            >
              วาดอีกชิ้น
            </button>
          </section>
        )}
      </div>
    </main>
  )
}
