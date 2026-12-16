'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { displayFont, thaiFont } from '@/lib/wall/fonts'
import { brand, hexA, LAMB_LEGS } from '@/lib/wall/brand'
import { wallSound } from '@/lib/wall/sound'
import Booth from './Booth'
import {
  BRUSHES,
  FREE_COLOR_ID,
  FREE_SHAPE_ID,
  MAX_IMAGE_BYTES,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  PEN_COLORS,
  SELFIE_BAUBLE,
  SELFIE_RETENTION_DAYS,
  SELFIE_SHAPE_ID,
  WALL_COLORS,
  WALL_SHAPES,
  type BrushId,
  type WallShape,
} from '@/lib/wall/shapes'

type Stroke = { brush: BrushId; color: string; size: number; points: [number, number][] }
type Step = 'shape' | 'camera' | 'booth' | 'adjust' | 'draw' | 'sent'
type SendResult = {
  drawing: { id: string; imageUrl: string }
  status: 'scheduled' | 'pending'
  showsInSeconds: number | null
  cooldownSeconds: number
}
/** After the drawing shows, the wall spotlights it for a few seconds before it joins the others. */
const BURST_READY_EXTRA_S = 6

const CANVAS_SIZE = 600 // internal drawing resolution
const EXPORT_SIZE = 360 // size of the PNG sent to the wall
const PEN_SIZES = [6, 14]
const PHOTO_SIZE = 600 // the selfie is cropped to this square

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
    } else if (brand.id === 'hibi') {
      STAMPS.leaf = new Path2D(
        'M0 -1 C0.75 -0.5 0.75 0.5 0 1 C-0.75 0.5 -0.75 -0.5 0 -1 Z M0 -0.7 L0 0.8'
      )
    } else {
      // Four-point sparkle for brands without the tea leaf
      STAMPS.leaf = new Path2D('M0 -1 Q0.12 -0.12 1 0 Q0.12 0.12 0 1 Q-0.12 0.12 -1 0 Q-0.12 -0.12 0 -1 Z')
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
  strokes: Stroke[],
  photo: HTMLCanvasElement | null = null,
  pose: LambPose = 'classic'
) {
  if (photo && brand.selfie.frame === 'lamb' && pose !== 'classic') return paintChibiLamb(ctx, size, photo, baseColor || '#ffffff', strokes, pose)
  if (photo && brand.selfie.frame === 'tama') return paintTamaSelfie(ctx, size, photo, baseColor || '#ffffff', strokes)
  if (photo && brand.selfie.frame === 'lamb') return paintLambSelfie(ctx, size, photo, baseColor || '#ffffff', strokes)
  if (photo) return paintSelfie(ctx, size, photo, baseColor || brand.theme.gold, strokes)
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

// Strokes for the selfie go on their own layer, so the eraser removes ink and shows the photo again
let strokeLayer: HTMLCanvasElement | null = null

// The guest's photo inside a Christmas bauble: hanging loop, photo circle with gloss, rim, and cap
function paintSelfie(ctx: CanvasRenderingContext2D, size: number, photo: HTMLCanvasElement, rim: string, strokes: Stroke[]) {
  const { cx, cy, r, capTop, capHeight, capWidth } = SELFIE_BAUBLE
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(size / 100, size / 100)

  // hanging loop
  ctx.strokeStyle = brand.theme.gold2
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, capTop - 2.6, 3.2, 0, Math.PI * 2)
  ctx.stroke()

  // the photo, clipped to the ball, with a soft gloss and darker edge so it reads as glass
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(photo, cx - r, cy - r, r * 2, r * 2)
  const edge = ctx.createRadialGradient(cx, cy, r * 0.62, cx, cy, r)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,.32)')
  ctx.fillStyle = edge
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  const gloss = ctx.createRadialGradient(cx - r * 0.42, cy - r * 0.5, 1, cx - r * 0.42, cy - r * 0.5, r * 0.55)
  gloss.addColorStop(0, 'rgba(255,255,255,.55)')
  gloss.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gloss
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  ctx.restore()

  // rim
  ctx.strokeStyle = rim
  ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,.45)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.arc(cx, cy, r - 1.7, Math.PI * 1.05, Math.PI * 1.6)
  ctx.stroke()

  // cap, over the top of the rim
  const capX = cx - capWidth / 2
  ctx.fillStyle = rim
  ctx.beginPath()
  ctx.roundRect(capX, capTop, capWidth, capHeight, 2.2)
  ctx.fill()
  ctx.fillStyle = 'rgba(0,0,0,.16)'
  for (let x = capX + 3; x < capX + capWidth - 1; x += 3.4) ctx.fillRect(x, capTop + 1.5, 0.9, capHeight - 3)
  ctx.fillStyle = 'rgba(255,255,255,.4)'
  ctx.fillRect(capX + 1, capTop + 1, capWidth - 2, capHeight * 0.28)
  ctx.restore()

  // the guest's decorations (unclipped, so a Santa hat can poke out of the ball)
  paintStrokeLayer(ctx, size, strokes)
}

// The guest's decorations on their own layer (unclipped, so a Santa hat can poke out)
function paintStrokeLayer(ctx: CanvasRenderingContext2D, size: number, strokes: Stroke[]) {
  if (!strokeLayer) strokeLayer = document.createElement('canvas')
  if (strokeLayer.width !== size) strokeLayer.width = strokeLayer.height = size
  const lctx = strokeLayer.getContext('2d')!
  lctx.clearRect(0, 0, size, size)
  lctx.save()
  lctx.scale(size / 100, size / 100)
  for (const s of strokes) drawStroke(lctx, s, null)
  lctx.restore()
  ctx.drawImage(strokeLayer, 0, 0)
}

// Relative brightness of "#rrggbb", 0 (black) to 1 (white)
function lightness(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

// "When I'm Tama": the guest's face in the face of the Tama ghost, its body in the chosen color,
// with little arms (one waving) and rosy cheeks
const TAMA_BODY =
  'M50 8 C73 8 85 27 85 50 L85 84 C81 92 76 87 72 93 C68 98 62 90 58 95 C54 99 48 90 44 95 ' +
  'C40 99 34 90 30 95 C25 99 19 90 15 91 L15 50 C15 27 27 8 50 8 Z'
const TAMA_FACE = { cx: 50, cy: 44, r: 25 } as const
function paintTamaSelfie(ctx: CanvasRenderingContext2D, size: number, photo: HTMLCanvasElement, body: string, strokes: Stroke[]) {
  const { cx, cy, r } = TAMA_FACE
  const line = lightness(body) < 0.35 ? brand.theme.gold2 : brand.theme.ink
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(size / 100, size / 100)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // arms behind the body: the left one waving up, the right one resting
  const arm = (x: number, y: number, rot: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2)
    ctx.fillStyle = body
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = line
    ctx.stroke()
    ctx.restore()
  }
  arm(12, 54, -0.9)
  arm(88, 66, 0.35)

  // body with a soft highlight
  const path = new Path2D(TAMA_BODY)
  ctx.fillStyle = body
  ctx.fill(path)
  ctx.save()
  ctx.clip(path)
  const shine = ctx.createRadialGradient(36, 24, 2, 40, 34, 52)
  shine.addColorStop(0, 'rgba(255,255,255,.55)')
  shine.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = shine
  ctx.fillRect(0, 0, 100, 100)
  const shade = ctx.createLinearGradient(0, 60, 0, 100)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,.12)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 100, 100)
  ctx.restore()
  ctx.lineWidth = 2.2
  ctx.strokeStyle = line
  ctx.stroke(path)

  // the face: the guest's photo in a round window
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(photo, cx - r, cy - r, r * 2, r * 2)
  const edge = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,.22)')
  ctx.fillStyle = edge
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  ctx.restore()
  ctx.lineWidth = 1.8
  ctx.strokeStyle = line
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()

  // rosy cheeks and two little sparkles, like the mascot
  ctx.fillStyle = hexA(brand.theme.accent, 0.5)
  for (const x of [29, 71]) {
    ctx.beginPath()
    ctx.ellipse(x, 76, 5.5, 3, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = brand.theme.gold
  for (const [x, y, k] of [[9, 30, 3.2], [92, 36, 2.4]] as const) {
    ctx.beginPath()
    ctx.moveTo(x, y - k)
    ctx.quadraticCurveTo(x, y, x + k, y)
    ctx.quadraticCurveTo(x, y, x, y + k)
    ctx.quadraticCurveTo(x, y, x - k, y)
    ctx.quadraticCurveTo(x, y, x, y - k)
    ctx.fill()
  }
  ctx.restore()

  paintStrokeLayer(ctx, size, strokes)
}

// The guest's face as a fluffy lamb: wool body and head in the chosen color, ears, legs,
// a red scarf with a gold bell, and the photo in a round window as its face
const LAMB_FACE = { cx: 50, cy: 42, r: 21 } as const
function woolPuffs(cx: number, cy: number, rx: number, ry: number, n: number, r: number): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, r]
  })
}
function paintCloud(ctx: CanvasRenderingContext2D, puffs: [number, number, number][], fill: string, line: string, lineWidth: number) {
  ctx.lineWidth = lineWidth * 2
  ctx.strokeStyle = line
  for (const [x, y, r] of puffs) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = fill
  for (const [x, y, r] of puffs) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}
function paintLambSelfie(ctx: CanvasRenderingContext2D, size: number, photo: HTMLCanvasElement, wool: string, strokes: Stroke[]) {
  const { cx, cy, r } = LAMB_FACE
  const dark = lightness(wool) < 0.4
  const line = dark ? '#2b1d17' : '#4a3328'
  const leg = dark ? '#3a2a22' : '#6e4d3d'
  const hoof = dark ? '#1f1510' : '#3d2a21'
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(size / 100, size / 100)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // four little legs with dark hooves (the wall walks them, so keep them below LAMB_LEGS.cut)
  for (const x of LAMB_LEGS.xs) {
    const w = LAMB_LEGS.w
    const top = LAMB_LEGS.top
    const bottom = LAMB_LEGS.bottom - 1
    ctx.fillStyle = leg
    ctx.strokeStyle = line
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.roundRect(x - w / 2, top, w, bottom - top, w / 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = hoof
    ctx.beginPath()
    ctx.roundRect(x - w / 2, bottom - 4.2, w, 4.2, [0, 0, w / 2, w / 2])
    ctx.fill()
    // a shine on each hoof
    ctx.fillStyle = 'rgba(255,255,255,.35)'
    ctx.beginPath()
    ctx.ellipse(x - 1.4, bottom - 2.4, 1.1, 0.7, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // a tail puff peeking out on the right
  paintCloud(ctx, [[79, 66, 5], [82, 62, 3.6]], wool, line, 1)
  // a round, fluffy body that ends above the hips
  const body: [number, number, number][] = [[50, 71, 13], ...woolPuffs(50, 71, 22, 7.5, 12, 7)]
  paintCloud(ctx, body, wool, line, 1.1)

  // floppy ears, behind the head
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(cx + side * 25, cy + 2)
    ctx.rotate(side * 0.95)
    ctx.fillStyle = wool
    ctx.strokeStyle = line
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(0, 0, 10, 5.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#f7a9b6'
    ctx.beginPath()
    ctx.ellipse(side * 1.8, 0, 6, 2.7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  // wool around the face (a ring of puffs, thicker on top)
  const head: [number, number, number][] = [
    ...woolPuffs(cx, cy, r + 2.5, r + 2.5, 14, 6.2),
    ...woolPuffs(cx, cy - 8, 13, 8, 7, 6.5).filter(([, y]) => y < cy - 6),
  ]
  paintCloud(ctx, head, wool, line, 1.1)

  // the face: the guest's photo in a round window
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(photo, cx - r, cy - r, r * 2, r * 2)
  const edge = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,.2)')
  ctx.fillStyle = edge
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  ctx.restore()
  ctx.lineWidth = 1.6
  ctx.strokeStyle = line
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  // a little wool fringe over the top of the face, with a curl
  paintCloud(ctx, [[cx - 8, cy - r + 1, 5], [cx, cy - r - 0.5, 5.6], [cx + 8, cy - r + 1, 5]], wool, line, 0.9)
  ctx.strokeStyle = line
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx + 0.6, cy - r - 1.2, 1.8, Math.PI * 0.9, Math.PI * 2.3)
  ctx.stroke()
  // a red bow on the wool, top left
  ctx.save()
  ctx.translate(cx - 13, cy - r - 2)
  ctx.rotate(-0.35)
  ctx.fillStyle = '#c8323a'
  ctx.strokeStyle = '#6e1519'
  ctx.lineWidth = 0.9
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(side * 6, -4.5, side * 6.5, 0)
    ctx.quadraticCurveTo(side * 6, 4.5, 0, 0)
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(0, 0, 1.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // a soft red scarf with a gold bell (ends above the hips)
  ctx.fillStyle = '#a3242a'
  ctx.strokeStyle = '#5e1316'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(31, 63)
  ctx.quadraticCurveTo(50, 70, 69, 63)
  ctx.lineTo(70, 68.5)
  ctx.quadraticCurveTo(50, 76, 30, 68.5)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(60, 69)
  ctx.lineTo(66, 68.5)
  ctx.lineTo(67, 81)
  ctx.lineTo(61, 81)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#e2b04a'
  ctx.strokeStyle = '#8a6420'
  ctx.beginPath()
  ctx.arc(50, 73, 3.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#8a6420'
  ctx.beginPath()
  ctx.arc(50, 74.2, 0.8, 0, Math.PI * 2)
  ctx.fill()

  // two sparkles
  ctx.fillStyle = brand.theme.gold
  for (const [x, y, k] of [[10, 22, 3.2], [91, 30, 2.4]] as const) {
    ctx.beginPath()
    ctx.moveTo(x, y - k)
    ctx.quadraticCurveTo(x, y, x + k, y)
    ctx.quadraticCurveTo(x, y, x, y + k)
    ctx.quadraticCurveTo(x, y, x - k, y)
    ctx.quadraticCurveTo(x, y, x, y - k)
    ctx.fill()
  }
  ctx.restore()

  paintStrokeLayer(ctx, size, strokes)
}

// ---- Lamb poses: a round, fluffy chibi lamb with the guest's face, in eight Christmas poses ----
type LambPose = 'classic' | 'wave' | 'heart' | 'bell' | 'gift' | 'cocoa' | 'love' | 'santa'
const LAMB_POSES: { id: LambPose; label: string }[] = [
  { id: 'wave', label: 'โบกมือ' },
  { id: 'heart', label: 'กอดหัวใจ' },
  { id: 'bell', label: 'กระดิ่ง' },
  { id: 'gift', label: 'ของขวัญ' },
  { id: 'cocoa', label: 'โกโก้' },
  { id: 'love', label: 'ส่งรัก' },
  { id: 'santa', label: 'ซานต้า' },
  { id: 'classic', label: 'ผ้าพันคอ' },
]
const CHIBI_FACE = { cx: 50, cy: 47, r: 19 } as const
const SKIN = '#f3d6c6' // ears, arms' tips and legs: a soft beige

function chibiArm(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, wool: string, line: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = wool
  ctx.strokeStyle = line
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.ellipse(0, 0, 7.5, 4.8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.9)
  ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.9, y - s * 0.95, x, y - s * 0.35)
  ctx.bezierCurveTo(x + s * 0.9, y - s * 0.95, x + s * 1.3, y + s * 0.1, x, y + s * 0.9)
  ctx.closePath()
}
function fillHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string, line: string) {
  heartPath(ctx, x, y, s)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = line
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.55)'
  ctx.beginPath()
  ctx.ellipse(x - s * 0.45, y - s * 0.2, s * 0.18, s * 0.12, -0.6, 0, Math.PI * 2)
  ctx.fill()
}

function paintChibiLamb(ctx: CanvasRenderingContext2D, size: number, photo: HTMLCanvasElement, wool: string, strokes: Stroke[], pose: LambPose) {
  const { cx, cy, r } = CHIBI_FACE
  const dark = lightness(wool) < 0.4
  const line = dark ? '#2b1d17' : '#4a3328'
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(size / 100, size / 100)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // stubby legs (the wall walks them, so the body ends above LAMB_LEGS.cut)
  for (const x of LAMB_LEGS.xs) {
    ctx.fillStyle = SKIN
    ctx.strokeStyle = line
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.roundRect(x - LAMB_LEGS.w / 2, LAMB_LEGS.top, LAMB_LEGS.w, LAMB_LEGS.bottom - 1 - LAMB_LEGS.top, LAMB_LEGS.w / 2)
    ctx.fill()
    ctx.stroke()
  }
  // arms that sit behind the body
  if (pose === 'wave') chibiArm(ctx, 85, 35, -1.25, wool, line)
  if (pose === 'santa') {
    chibiArm(ctx, 18, 38, 1.0, wool, line)
    chibiArm(ctx, 82, 38, -1.0, wool, line)
  }
  // one big round cloud of wool
  paintCloud(ctx, [[50, 52, 24], ...woolPuffs(50, 53, 29, 23.5, 18, 8)], wool, line, 1.2)

  // the face: the guest's photo in a round window
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(photo, cx - r, cy - r, r * 2, r * 2)
  const edge = ctx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,.18)')
  ctx.fillStyle = edge
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  // rosy cheeks
  ctx.fillStyle = 'rgba(255,120,140,.32)'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(cx + side * 11.5, cy + 7, 4, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = line
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  // a fluffy fringe over the forehead
  paintCloud(ctx, [[cx - 10, cy - r + 1.5, 5.4], [cx - 3.5, cy - r - 0.5, 6], [cx + 3.5, cy - r - 0.5, 6], [cx + 10, cy - r + 1.5, 5.4]], wool, line, 0.9)
  // floppy ears beside the face
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(cx + side * 21.5, cy + 0.5)
    ctx.rotate(side * 1.3)
    ctx.fillStyle = SKIN
    ctx.strokeStyle = line
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.ellipse(0, 0, 8.5, 4.4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#f2a7b3'
    ctx.beginPath()
    ctx.ellipse(side * 1.2, 0, 4.8, 2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // what the lamb holds or wears
  const gold = '#e9b949'
  const goldLine = '#8a6420'
  const red = '#c8323a'
  const redLine = '#6e1519'
  if (pose === 'wave') {
    chibiArm(ctx, 22, 70, 0.5, wool, line)
    ctx.strokeStyle = line
    ctx.lineWidth = 1.1
    for (const [a, b] of [[88, 26], [93, 33]] as const) {
      ctx.beginPath()
      ctx.moveTo(a, b)
      ctx.quadraticCurveTo(a + 3, b + 2, a + 3.5, b + 5)
      ctx.stroke()
    }
  } else if (pose === 'heart') {
    fillHeart(ctx, 50, 71, 12, '#f36f8f', '#8e2440')
    chibiArm(ctx, 36, 72, 0.9, wool, line)
    chibiArm(ctx, 64, 72, -0.9, wool, line)
  } else if (pose === 'bell') {
    ctx.fillStyle = gold
    ctx.strokeStyle = goldLine
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(43, 79)
    ctx.quadraticCurveTo(42, 64, 50, 63)
    ctx.quadraticCurveTo(58, 64, 57, 79)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(50, 80.5, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // a red bow on top
    ctx.fillStyle = red
    ctx.strokeStyle = redLine
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(50, 63)
      ctx.quadraticCurveTo(50 + side * 6, 58, 50 + side * 6.5, 63)
      ctx.quadraticCurveTo(50 + side * 6, 67, 50, 63)
      ctx.fill()
      ctx.stroke()
    }
    chibiArm(ctx, 39, 72, 0.9, wool, line)
    chibiArm(ctx, 61, 72, -0.9, wool, line)
  } else if (pose === 'gift') {
    ctx.fillStyle = red
    ctx.strokeStyle = redLine
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(39, 65, 22, 16, 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = gold
    ctx.fillRect(47.8, 65, 4.4, 16)
    ctx.fillRect(39, 70.5, 22, 4)
    ctx.strokeStyle = goldLine
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(50, 65)
      ctx.quadraticCurveTo(50 + side * 7, 58, 50 + side * 4, 64)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    chibiArm(ctx, 37, 74, 0.8, wool, line)
    chibiArm(ctx, 63, 74, -0.8, wool, line)
  } else if (pose === 'cocoa') {
    // a mug of cocoa with steam
    ctx.fillStyle = '#7fc8d8'
    ctx.strokeStyle = '#2f6672'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(60, 64, 14, 15, [1, 1, 3, 3])
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(75, 71, 3.4, -Math.PI / 2, Math.PI / 2)
    ctx.stroke()
    ctx.fillStyle = '#8a5a3c'
    ctx.beginPath()
    ctx.ellipse(67, 64.5, 6.5, 1.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.9)'
    ctx.lineWidth = 1.1
    for (const x of [64, 69]) {
      ctx.beginPath()
      ctx.moveTo(x, 61)
      ctx.bezierCurveTo(x - 2, 58, x + 2, 56, x, 53)
      ctx.stroke()
    }
    chibiArm(ctx, 58, 73, -0.5, wool, line)
    chibiArm(ctx, 30, 72, 0.6, wool, line)
  } else if (pose === 'love') {
    chibiArm(ctx, 17, 60, 0.3, wool, line)
    chibiArm(ctx, 83, 60, -0.3, wool, line)
    for (const [x, y, k] of [[10, 22, 4.6], [90, 20, 5.2], [6, 40, 3.4], [94, 40, 3.6], [80, 8, 3]] as const) fillHeart(ctx, x, y, k, '#ef5b6e', '#8e2440')
  } else if (pose === 'santa') {
    // a Santa hat over the wool
    ctx.fillStyle = red
    ctx.strokeStyle = redLine
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(30, 26)
    ctx.quadraticCurveTo(38, 4, 60, 6)
    ctx.quadraticCurveTo(72, 8, 76, 18)
    ctx.quadraticCurveTo(70, 14, 68, 24)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#b9b0a8'
    ctx.beginPath()
    ctx.arc(76, 19, 4.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(27, 23, 44, 7.5, 3.75)
    ctx.fill()
    ctx.stroke()
    chibiArm(ctx, 30, 74, 0.7, wool, line)
    chibiArm(ctx, 70, 74, -0.7, wool, line)
  }

  // two sparkles
  ctx.fillStyle = brand.theme.gold
  for (const [x, y, k] of pose === 'love' ? ([] as const) : ([[9, 24, 3], [92, 52, 2.3]] as const)) {
    ctx.beginPath()
    ctx.moveTo(x, y - k)
    ctx.quadraticCurveTo(x, y, x + k, y)
    ctx.quadraticCurveTo(x, y, x, y + k)
    ctx.quadraticCurveTo(x, y, x - k, y)
    ctx.quadraticCurveTo(x, y, x, y - k)
    ctx.fill()
  }
  ctx.restore()
  paintStrokeLayer(ctx, size, strokes)
}

// The guest's photo is kept whole (mirrored for the front camera, at most SOURCE_MAX px a side),
// and a square crop of it, set by zoom and position, goes into the frame.
const SOURCE_MAX = 1600
const MAX_ZOOM = 4
type Crop = { zoom: number; x: number; y: number } // x, y = crop center in source pixels

function sourceCanvas(src: CanvasImageSource, w: number, h: number, mirror: boolean) {
  const k = Math.min(1, SOURCE_MAX / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.round(w * k)
  c.height = Math.round(h * k)
  const ctx = c.getContext('2d')!
  if (mirror) {
    ctx.translate(c.width, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(src, 0, 0, c.width, c.height)
  return c
}

// Start a little above center, where faces usually are
function defaultCrop(src: HTMLCanvasElement): Crop {
  const side = Math.min(src.width, src.height)
  return { zoom: 1, x: src.width / 2, y: (src.height - side) * 0.35 + side / 2 }
}

// Keep the zoom in range and the crop inside the photo
function clampCrop(src: HTMLCanvasElement, c: Crop): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, c.zoom))
  const half = Math.min(src.width, src.height) / zoom / 2
  const fit = (v: number, max: number) => Math.min(max - half, Math.max(half, v))
  return { zoom, x: fit(c.x, src.width), y: fit(c.y, src.height) }
}

function cropPhoto(src: HTMLCanvasElement, c: Crop) {
  const side = Math.min(src.width, src.height) / c.zoom
  const out = document.createElement('canvas')
  out.width = out.height = PHOTO_SIZE
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, c.x - side / 2, c.y - side / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
  return out
}

// A selfie as a small file: WebP when the browser can make it, otherwise PNG, shrinking until it fits
function exportPhotoImage(src: HTMLCanvasElement) {
  for (const size of [src.width, 300, 240]) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    c.getContext('2d')!.drawImage(src, 0, 0, size, size)
    for (const q of [0.88, 0.78, 0.65]) {
      const webp = c.toDataURL('image/webp', q)
      if (!webp.startsWith('data:image/webp')) break // no WebP encoder (older Safari)
      if (webp.length <= MAX_IMAGE_BYTES) return webp
    }
    const png = c.toDataURL('image/png')
    if (png.length <= MAX_IMAGE_BYTES) return png
  }
  return null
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
  ctx.fillStyle = brand.stickerOutline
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
  const KEY = `${brand.id}-wall-device`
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

const COOLDOWN_KEY = `${brand.id}-wall-next-send`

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

// 1080 x 1920 story image: the brand frame, the drawing in the card, and the text band
async function makeStoryImage(drawing: HTMLCanvasElement, name: string, message: string) {
  const W = 1080
  const H = 1920
  const th = brand.theme
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const frame = await loadImage(brand.images.story)
  ctx.drawImage(frame, 0, 0, W, H)

  // the card's inner area is about x 150-925, y 420-1195 in the frame
  const box = 700
  const cx = 537
  const cy = 808
  if (!brand.images.storyHasCard) {
    // this frame is only a background: draw the card, the logo above it and the mascot beside it
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.25)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 16
    ctx.fillStyle = th.card
    ctx.beginPath()
    ctx.roundRect(cx - box / 2 - 50, cy - box / 2 - 50, box + 100, box + 100, 72)
    ctx.fill()
    ctx.restore()
    if (brand.logo) {
      const logo = await loadImage(brand.logo.src).catch(() => null)
      if (logo) {
        const lw = 560
        const lh = (lw * brand.logo.height) / brand.logo.width
        ctx.save()
        ctx.fillStyle = hexA(th.card, 0.92)
        ctx.beginPath()
        ctx.roundRect(W / 2 - lw / 2 - 40, 150 - lh / 2 - 26, lw + 80, lh + 52, 60)
        ctx.fill()
        ctx.restore()
        ctx.drawImage(logo, W / 2 - lw / 2, 150 - lh / 2, lw, lh)
      }
    }
  }
  // a soft "night" behind the drawing, like the wall
  ctx.save()
  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, box * 0.62)
  g.addColorStop(0, th.canvas)
  g.addColorStop(1, th.wallDeep)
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
  if (!brand.images.storyHasCard && brand.mascot) {
    const m = await loadImage(brand.mascot.peek).catch(() => null)
    if (m) ctx.drawImage(m, cx + box / 2 - 150, cy + box / 2 - 150, 260, (260 * m.height) / m.width)
  }

  const thai = thaiFont.style.fontFamily
  const display = displayFont.style.fontFamily
  await Promise.all([
    document.fonts.load(`700 60px ${display}`),
    document.fonts.load(`italic 700 60px ${display}`),
    document.fonts.load(`600 48px ${thai}`),
  ]).catch(() => undefined)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // a frame with its own dark text band uses light text; a light background frame uses the ink colors
  const light = !brand.images.storyHasCard
  const ink = { text: light ? th.ink : th.onPrimary, name: light ? th.accent : th.gold, tag: light ? th.goldText : hexA(th.gold, 0.9) }
  const gold = ctx.createLinearGradient(0, 1270, 0, 1340)
  gold.addColorStop(0, light ? th.accent : th.titleMid)
  gold.addColorStop(1, light ? th.primary : th.titleTo)
  ctx.fillStyle = gold
  let titlePx = 74
  ctx.font = `${brand.titleItalic ? 'italic ' : ''}700 ${titlePx}px ${display}`
  while (titlePx > 40 && ctx.measureText(brand.title.join(' ')).width > W - 140) {
    titlePx -= 2
    ctx.font = `${brand.titleItalic ? 'italic ' : ''}700 ${titlePx}px ${display}`
  }
  ctx.fillText(brand.title.join(' '), W / 2, 1305)

  let y = 1390
  ctx.fillStyle = ink.text
  if (message) {
    ctx.font = `700 46px ${thai}`
    for (const l of wrapText(ctx, `“${message}”`, 880)) {
      ctx.fillText(l, W / 2, y)
      y += 58
    }
    if (name) {
      ctx.fillStyle = ink.name
      ctx.font = `600 36px ${thai}`
      ctx.fillText(`จาก ${name}`, W / 2, y)
      y += 52
    }
  } else {
    ctx.font = `600 46px ${thai}`
    ctx.fillText(name ? `จาก ${name}` : 'คำอวยพรของฉันขึ้นจอแล้ว ✨', W / 2, y)
    y += 58
  }

  const tag = process.env.NEXT_PUBLIC_WALL_HASHTAG || brand.hashtag
  ctx.fillStyle = ink.tag
  ctx.font = `500 32px ${thai}`
  ctx.fillText(`${brand.name}  ·  ${tag}`, W / 2, y + 10)

  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png')
  )
}

export default function DrawPage() {
  const [step, setStep] = useState<Step>('shape')
  const [shape, setShape] = useState<WallShape | null>(WALL_SHAPES[0]) // null = draw your own
  const [colorId, setColorId] = useState(WALL_COLORS[0].id)
  const [pose, setPose] = useState<LambPose>('wave')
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
  const [burstUntil, setBurstUntil] = useState(0) // cooldown after pressing "burst"
  const [burstNote, setBurstNote] = useState('')
  const [story, setStory] = useState<{ url: string; blob: Blob } | null>(null)
  const [sharing, setSharing] = useState(false)
  const [selfie, setSelfie] = useState(false) // selfie bauble mode
  const [photoSrc, setPhotoSrc] = useState<HTMLCanvasElement | null>(null)
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 })
  const photo = useMemo(() => (photoSrc ? cropPhoto(photoSrc, crop) : null), [photoSrc, crop])
  const [consent, setConsent] = useState(false)
  const [camState, setCamState] = useState<'starting' | 'ready' | 'failed'>('starting')

  const burstReadyAt = result && result.status === 'scheduled' ? sentAt + ((result.showsInSeconds ?? 0) + BURST_READY_EXTRA_S) * 1000 : 0

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef<Stroke | null>(null)
  const pointerRef = useRef<number | null>(null)
  const exportRef = useRef<HTMLCanvasElement | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const adjustRef = useRef<HTMLCanvasElement>(null)
  const adjustPointers = useRef(new Map<number, { x: number; y: number }>())
  const isFree = shape === null && !selfie
  const baseColor = isFree ? null : WALL_COLORS.find((c) => c.id === colorId)!.hex
  const selfiePhoto = selfie ? photo : null

  // remember the cooldown across reloads
  useEffect(() => {
    const saved = Number(localStorage.getItem(COOLDOWN_KEY) || 0)
    if (saved > Date.now()) setNextSendAt(saved)
  }, [])
  useEffect(() => {
    const burstTicking = step === 'sent' && result?.status === 'scheduled' && (burstUntil > now || burstReadyAt > now)
    if (nextSendAt <= now && !(result?.showsInSeconds && step === 'sent') && !burstTicking) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextSendAt, now, result, step, burstUntil])

  // small previews of every lamb pose, with the guest's face and wool colour
  const [poseThumbs, setPoseThumbs] = useState<Partial<Record<LambPose, string>>>({})
  useEffect(() => {
    if (!selfiePhoto || brand.selfie.frame !== 'lamb') return
    const c = document.createElement('canvas')
    c.width = c.height = 112
    const g = c.getContext('2d')!
    const out: Partial<Record<LambPose, string>> = {}
    for (const p of LAMB_POSES) {
      paint(g, 112, null, baseColor, [], selfiePhoto, p.id)
      out[p.id] = c.toDataURL('image/png')
    }
    setPoseThumbs(out)
  }, [selfiePhoto, baseColor])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const all = drawingRef.current ? [...strokes, drawingRef.current] : strokes
    paint(canvas.getContext('2d')!, CANVAS_SIZE, shape, baseColor, all, selfiePhoto, pose)
  }, [strokes, shape, baseColor, selfiePhoto, pose])

  // front camera for the selfie bauble; stopped when leaving the camera screen
  useEffect(() => {
    if (step !== 'camera') return
    let stream: MediaStream | null = null
    let cancelled = false
    setCamState('starting')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('failed')
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const v = videoRef.current
        if (v) {
          v.srcObject = s
          await v.play().catch(() => undefined)
        }
        setCamState('ready')
      })
      .catch(() => !cancelled && setCamState('failed'))
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [step])

  function takePhoto() {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    acceptPhoto(sourceCanvas(v, v.videoWidth, v.videoHeight, true)) // mirrored, like the preview
  }

  function acceptPhoto(src: HTMLCanvasElement) {
    setPhotoSrc(src)
    setCrop(defaultCrop(src))
    setError(null)
    setStep('adjust')
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const url = URL.createObjectURL(file)
    try {
      const img = await loadImage(url)
      acceptPhoto(sourceCanvas(img, img.naturalWidth, img.naturalHeight, false))
    } catch {
      setError('เปิดรูปนี้ไม่ได้ ลองรูปอื่นนะคะ')
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  useEffect(() => {
    if (step === 'draw') redraw()
  }, [step, redraw])

  // ---- adjust the photo: drag to move, pinch / wheel / slider to zoom ----
  const photoWindowR =
    brand.selfie.frame === 'tama' ? TAMA_FACE.r : brand.selfie.frame === 'lamb' ? (pose === 'classic' ? LAMB_FACE.r : CHIBI_FACE.r) : SELFIE_BAUBLE.r // in 0..100 canvas units

  useEffect(() => {
    if (step !== 'adjust' || !adjustRef.current) return
    paint(adjustRef.current.getContext('2d')!, CANVAS_SIZE, null, baseColor, strokes, photo, pose)
  }, [step, photo, baseColor, strokes])

  const moveCrop = useCallback(
    (dxCss: number, dyCss: number, zoomBy: number, widthCss: number) => {
      if (!photoSrc) return
      setCrop((c) => {
        const side = Math.min(photoSrc.width, photoSrc.height) / c.zoom
        const srcPerCss = side / ((widthCss * 2 * photoWindowR) / 100)
        return clampCrop(photoSrc, { zoom: c.zoom * zoomBy, x: c.x - dxCss * srcPerCss, y: c.y - dyCss * srcPerCss })
      })
    },
    [photoSrc, photoWindowR],
  )

  function onAdjustDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    adjustPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  function onAdjustMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const pts = adjustPointers.current
    const prev = pts.get(e.pointerId)
    if (!prev) return
    const width = e.currentTarget.getBoundingClientRect().width
    const next = { x: e.clientX, y: e.clientY }
    if (pts.size === 1) {
      moveCrop(next.x - prev.x, next.y - prev.y, 1, width)
    } else {
      const other = [...pts.entries()].find(([id]) => id !== e.pointerId)![1]
      const before = Math.hypot(prev.x - other.x, prev.y - other.y)
      const after = Math.hypot(next.x - other.x, next.y - other.y)
      // the midpoint moves half as far as this finger
      moveCrop((next.x - prev.x) / 2, (next.y - prev.y) / 2, before > 0 ? after / before : 1, width)
    }
    pts.set(e.pointerId, next)
  }
  function onAdjustUp(e: React.PointerEvent<HTMLCanvasElement>) {
    adjustPointers.current.delete(e.pointerId)
  }

  // mouse wheel zoom (desktop); a native listener so the page doesn't scroll
  useEffect(() => {
    const el = adjustRef.current
    if (step !== 'adjust' || !el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      moveCrop(0, 0, Math.exp(-e.deltaY * 0.0015), el.getBoundingClientRect().width)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [step, moveCrop])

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
    setSelfie(false)
    setShape(next)
    setStrokes([])
    setBrush('pen')
    setStep('draw')
  }

  function startSelfie() {
    setSelfie(true)
    setShape(null)
    setColorId(brand.selfie.rimColorId)
    setStrokes([])
    setBrush('pen')
    setError(null)
    setStep(brand.booth ? 'booth' : 'camera')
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
    wallSound.unlock() // the tap on "send" lets the phone play the little jingle later
    const hasInk = strokes.some((s) => s.brush !== 'eraser')
    if (isFree && !hasInk) {
      setError('วาดอะไรสักหน่อยก่อนส่งนะคะ ✏️')
      return
    }
    if (selfie && !photo) {
      setError('ถ่ายรูปก่อนนะคะ 📸')
      return
    }
    if (selfie && !consent) {
      setError('กรุณากดยินยอมให้แสดงภาพใบหน้าก่อนส่งนะคะ')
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
      paint(out.getContext('2d')!, EXPORT_SIZE, shape, baseColor, strokes, selfiePhoto, pose)
      if (isFree || selfie) out = withStickerOutline(out)
      // a bigger copy for the story image
      let big = document.createElement('canvas')
      big.width = big.height = 720
      paint(big.getContext('2d')!, 720, shape, baseColor, strokes, selfiePhoto, pose)
      if (isFree || selfie) big = withStickerOutline(big)
      exportRef.current = big
      const image = selfie ? exportPhotoImage(out) : out.toDataURL('image/png')
      if (!image) throw new Error('image too large')

      const res = await fetch('/api/wall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wall-device': deviceId() },
        body: JSON.stringify({
          shape: selfie ? SELFIE_SHAPE_ID : shape ? shape.id : FREE_SHAPE_ID,
          color: isFree ? FREE_COLOR_ID : colorId,
          image,
          name,
          message,
          ...(selfie ? { consent: true } : {}),
        }),
      })
      if (res.status === 429) {
        const data = await res.json().catch(() => ({}))
        const wait = Number(data.retryAfter) || 10
        startCooldown(wait)
        setError(`ส่งถี่ไปนิดนึง รออีก ${wait} วินาทีแล้วส่งใหม่นะคะ`)
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as SendResult
      setResult(data)
      setPreview(image)
      setSentMessage(message.replace(/\s+/g, ' ').trim())
      setSentAt(Date.now())
      setBurstUntil(0)
      setBurstNote('')
      setStory(null)
      if (data.cooldownSeconds) startCooldown(data.cooldownSeconds)
      setStep('sent')
      wallSound.sent()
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
      const file = new File([s.blob], `${brand.id}-wish-wall.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${brand.name} · ${brand.title.join(' ')}` }).catch(() => undefined)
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
    setSelfie(false)
    setPhotoSrc(null)
    setConsent(false)
    setName('')
    setMessage('')
    setError(null)
    setStory(null)
    setStep('shape')
  }

  async function burstOnWall() {
    if (!result) return
    setBurstNote('')
    try {
      const res = await fetch(`/api/wall/${encodeURIComponent(result.drawing.id)}/burst`, {
        method: 'POST',
        headers: { 'x-wall-device': deviceId() },
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setBurstUntil(Date.now() + (Number(data.cooldownSeconds) || 12) * 1000)
        setBurstNote('ดูที่จอเลย! รูปของคุณกำลังระเบิดเป็นกากเพชร ✨')
      } else if (res.status === 429) {
        setBurstUntil(Date.now() + (Number(data.retryAfter) || 5) * 1000)
      } else if (res.status === 403) {
        setBurstNote('ตอนนี้รูปนี้ระเบิดไม่ได้ (อาจถูกซ่อนจากจอแล้ว)')
      } else setBurstNote('ส่งคำสั่งไม่สำเร็จ ลองอีกครั้งนะคะ')
    } catch {
      setBurstNote('ส่งคำสั่งไม่สำเร็จ ลองอีกครั้งนะคะ')
    }
  }
  const burstReadyIn = Math.max(0, Math.ceil((burstReadyAt - now) / 1000))
  const burstWait = Math.max(0, Math.ceil((burstUntil - now) / 1000))

  const reward = process.env.NEXT_PUBLIC_WALL_REWARD
  const showsIn = result?.showsInSeconds ? Math.max(0, result.showsInSeconds - Math.floor((now - sentAt) / 1000)) : 0

  const card = 'rounded-[28px] border border-w-border bg-w-card/90 shadow-[0_10px_30px_-12px_rgb(var(--w-wall-deep)/.35)] backdrop-blur-sm'

  return (
    <main
      className="min-h-[100dvh] select-none bg-w-page text-w-ink"
      style={{ background: `${brand.theme.page} url('${brand.images.phone}') center top / cover fixed` }}
    >
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-6 pt-6">
        <header className="mx-auto mb-4 rounded-[26px] bg-w-card/85 px-6 py-3 text-center shadow-[0_8px_24px_-14px_rgb(var(--w-wall-deep)/.5)] backdrop-blur-sm">
          {brand.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.logo.src}
              alt={brand.name}
              className={`mx-auto w-auto ${brand.logo.width / brand.logo.height < 3 ? 'h-14' : 'h-9'}`}
            />
          ) : (
            <p className="font-[family-name:var(--font-wall-display)] text-[11px] font-semibold uppercase tracking-[0.4em] text-w-gold-text">
              {brand.kicker}
            </p>
          )}
          <h1 className={`mt-1 font-[family-name:var(--font-wall-display)] text-[29px] font-bold leading-none whitespace-nowrap ${brand.titleItalic ? 'italic' : ''}`}>
            {brand.title.join(' ').length > 20 ? (
              // a long title: the first word on its own smaller line
              <>
                <span className="block text-[20px] text-w-accent">{brand.title[0]}</span>
                <span className="mt-0.5 block text-[26px] text-w-primary">{brand.title[1]}</span>
              </>
            ) : (
              <>
                <span className="text-w-accent">{brand.title[0]}</span> <span className="text-w-primary">{brand.title[1]}</span>
              </>
            )}
          </h1>
          <p className="mt-2 text-sm text-w-ink/75">{brand.subtitle}</p>
        </header>

        {step === 'shape' && (
          <section className="flex flex-1 flex-col gap-4">
            {brand.selfie.enabled && (
              <button
                onClick={startSelfie}
                className="relative flex items-center gap-4 overflow-hidden rounded-[28px] border-2 border-w-gold2 bg-gradient-to-br from-w-primary to-w-canvas px-5 py-4 text-left text-w-on-primary shadow-[0_12px_30px_-12px_rgb(var(--w-canvas)/.9)] transition active:scale-[.98]"
              >
                <span className="absolute right-3 top-2 rounded-full bg-w-accent px-2 py-0.5 text-[10px] font-bold tracking-wide">ใหม่!</span>
                {brand.selfie.frame !== 'bauble' && brand.mascot ? (
                  <span className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={brand.mascot.wave} alt="" className="h-16 w-16 object-contain drop-shadow" />
                    <span className="absolute -bottom-1 -right-1 text-xl">🤳</span>
                  </span>
                ) : (
                  <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-w-on-primary/15 text-3xl ring-[3px] ring-w-gold">
                    <span className="absolute -top-2.5 h-3 w-5 rounded-sm bg-w-gold" />
                    🤳
                  </span>
                )}
                <span className="flex-1">
                  <span className="block text-lg font-bold">{brand.selfie.title}</span>
                  <span className="text-sm text-w-on-primary/80">{brand.selfie.desc}</span>
                </span>
                <span className="text-2xl text-w-gold">›</span>
              </button>
            )}

            <button onClick={() => start(null)} className={`${card} flex items-center gap-4 px-5 py-4 text-left transition active:scale-[.98]`}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-w-primary text-3xl shadow-inner">✍️</span>
              <span className="flex-1">
                <span className="block text-lg font-bold">วาดเองอิสระ</span>
                <span className="text-sm text-w-ink/70">ใช้นิ้ววาดอะไรก็ได้บนกระดาษเปล่า</span>
              </span>
              <span className="text-2xl text-w-gold3">›</span>
            </button>

            <div className={`${card} p-4`}>
              <h2 className="mb-3 text-center text-[15px] font-semibold">หรือเลือกรูปทรง แล้วแต่งลายด้วยนิ้ว</h2>
              <div className="grid grid-cols-4 gap-2">
                {WALL_SHAPES.map((s, i) => (
                  <button
                    key={s.id}
                    onClick={() => start(s)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-w-chip py-3 transition active:scale-95"
                  >
                    <ShapeIcon shape={s} fill={[brand.theme.primary, brand.theme.accent, brand.theme.gold3][i % 3]} className="h-12 w-12 drop-shadow-sm" />
                    <span className="text-[11px] font-medium">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-center text-xs text-w-ink/60">ภาพจะลอยขึ้นจอ{brand.place}ภายในไม่กี่วินาที ✨</p>
          </section>
        )}

        {step === 'camera' && (
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep('shape')} className="rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm">
                ‹ กลับ
              </button>
              <span className="rounded-full bg-w-primary px-3 py-1.5 text-sm font-medium text-w-on-primary">ถ่ายรูป{brand.selfie.title}</span>
            </div>

            <div className={`${card} p-4`}>
              <div className="relative mx-auto aspect-square w-full max-w-[42dvh] overflow-hidden rounded-full bg-w-canvas ring-[6px] ring-w-gold">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full -scale-x-100 object-cover ${camState === 'ready' ? '' : 'opacity-0'}`}
                  style={{ objectPosition: '50% 35%' }}
                />
                {camState !== 'ready' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-w-on-primary/85">
                    <span className="text-4xl">{camState === 'starting' ? '📷' : '🙈'}</span>
                    {camState === 'starting' ? 'กำลังเปิดกล้อง… กด “อนุญาต” ถ้ามีถามนะคะ' : 'เปิดกล้องในหน้านี้ไม่ได้ ใช้ปุ่มด้านล่างแทนได้เลย'}
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_40px_rgba(0,0,0,.35)]" />
              </div>
              <p className="mt-3 text-center text-xs text-w-ink/65">จัดหน้าให้อยู่กลางวงกลม แล้วกดถ่าย</p>

              {camState === 'ready' && (
                <button
                  onClick={takePhoto}
                  className="mt-3 w-full rounded-full bg-gradient-to-b from-w-btn-from to-w-btn-to py-4 text-lg font-bold text-w-on-primary shadow-[0_10px_24px_-8px_rgb(var(--w-btn-from)/.8)] active:scale-[.98]"
                >
                  📸 ถ่ายเลย
                </button>
              )}
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <label className="cursor-pointer rounded-full border border-w-border bg-white/70 py-2.5 text-center font-medium">
                  🤳 กล้องของเครื่อง
                  <input type="file" accept="image/*" capture="user" className="hidden" onChange={pickPhoto} />
                </label>
                <label className="cursor-pointer rounded-full border border-w-border bg-white/70 py-2.5 text-center font-medium">
                  🖼 เลือกจากอัลบั้ม
                  <input type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
                </label>
              </div>
            </div>

            {error && <p className="rounded-2xl bg-w-accent/10 px-3 py-2 text-center text-sm font-medium text-w-error">{error}</p>}
            <p className="px-2 text-center text-xs leading-relaxed text-w-ink/60">
              รูปจะยังไม่ถูกส่งไปไหนจนกว่าคุณจะกด “ยินยอม” และ “ส่งขึ้นจอ” ในขั้นต่อไป
            </p>
          </section>
        )}

        {step === 'booth' && brand.booth && (
          <Booth
            card={card}
            onBack={() => setStep('shape')}
            onFace={(shot, face) => {
              setPhotoSrc(shot)
              setCrop(clampCrop(shot, { zoom: Math.min(shot.width, shot.height) / face.side, x: face.cx, y: face.cy }))
              setError(null)
              setStep('adjust')
            }}
          />
        )}

        {step === 'adjust' && photoSrc && (
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep(brand.booth ? 'booth' : 'camera')} className="rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm">
                ‹ ถ่ายใหม่
              </button>
              <span className="rounded-full bg-w-primary px-3 py-1.5 text-sm font-medium text-w-on-primary">ปรับรูปให้พอดี</span>
            </div>

            <div className={`${card} p-2.5`}>
              <div
                className="rounded-[20px] bg-w-canvas bg-[radial-gradient(rgb(var(--w-gold)/.16)_1px,transparent_1px)] p-1 [background-size:16px_16px]"
                style={{ boxShadow: 'inset 0 0 0 2px rgb(var(--w-gold2) / .55)' }}
              >
                <canvas
                  ref={adjustRef}
                  width={CANVAS_SIZE}
                  height={CANVAS_SIZE}
                  className="mx-auto block aspect-square w-full max-w-[46dvh] cursor-grab touch-none active:cursor-grabbing"
                  onPointerDown={onAdjustDown}
                  onPointerMove={onAdjustMove}
                  onPointerUp={onAdjustUp}
                  onPointerCancel={onAdjustUp}
                />
              </div>
              <p className="mt-1.5 text-center text-[11px] text-w-ink/55">ลากเพื่อเลื่อนรูป · ใช้สองนิ้วถ่างหรือหุบเพื่อย่อขยาย</p>
            </div>

            <div className={`${card} flex flex-col gap-3 p-3`}>
              <div className="flex items-center gap-2">
                <button
                  aria-label="ย่อ"
                  onClick={() => moveCrop(0, 0, 1 / 1.2, 1)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-w-chip text-lg font-bold text-w-primary"
                >
                  −
                </button>
                <input
                  type="range"
                  aria-label="ย่อขยายรูป"
                  min={1}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={crop.zoom}
                  onChange={(e) => setCrop((c) => clampCrop(photoSrc, { ...c, zoom: Number(e.target.value) }))}
                  className="flex-1 accent-[rgb(var(--w-primary))]"
                />
                <button
                  aria-label="ขยาย"
                  onClick={() => moveCrop(0, 0, 1.2, 1)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-w-chip text-lg font-bold text-w-primary"
                >
                  +
                </button>
              </div>
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <button
                  onClick={() => setCrop(defaultCrop(photoSrc))}
                  className="rounded-full border border-w-border bg-white/70 px-4 py-3 text-sm font-medium"
                >
                  ↺ เริ่มใหม่
                </button>
                <button
                  onClick={() => setStep('draw')}
                  className="rounded-full bg-gradient-to-b from-w-btn-from to-w-btn-to py-3 text-base font-bold text-w-on-primary shadow-[0_10px_24px_-8px_rgb(var(--w-btn-from)/.8)] active:scale-[.98]"
                >
                  ✓ ใช้รูปนี้ แล้วไปแต่งต่อ
                </button>
              </div>
            </div>
          </section>
        )}

        {step === 'draw' && (
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setStep('shape')} className="rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm">
                ‹ เปลี่ยนแบบ
              </button>
              {selfie && (
                <div className="flex gap-1.5">
                  <button onClick={() => setStep(brand.booth ? 'booth' : 'camera')} className="whitespace-nowrap rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm">
                    📸 ถ่ายใหม่
                  </button>
                  <button onClick={() => setStep('adjust')} className="whitespace-nowrap rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm">
                    🔍 ปรับรูป
                  </button>
                </div>
              )}
              {!selfie && (
                <span className="rounded-full bg-w-primary px-3 py-1.5 text-sm font-medium text-w-on-primary">
                  {shape ? `แต่ง${shape.label}` : 'วาดเองอิสระ'}
                </span>
              )}
            </div>

            <div className={`${card} p-2.5`}>
              <div
                className="rounded-[20px] bg-w-canvas bg-[radial-gradient(rgb(var(--w-gold)/.16)_1px,transparent_1px)] p-1 [background-size:16px_16px]"
                style={{ boxShadow: 'inset 0 0 0 2px rgb(var(--w-gold2) / .55)' }}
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
              <p className="mt-1.5 text-center text-[11px] text-w-ink/55">
                {selfie ? brand.selfie.hint : 'พื้นนี้คือสีบนจอจริง'}
              </p>
            </div>

            <div className={`${card} flex flex-col gap-3 p-3`}>
              {selfie && brand.selfie.frame === 'lamb' && (
                <div>
                  <span className="text-xs font-medium text-w-ink/70">ท่าทางลูกแกะ</span>
                  <div className="-mx-1 mt-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                    {LAMB_POSES.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setPose(p.id)}
                        aria-pressed={p.id === pose}
                        className={`flex w-[68px] shrink-0 flex-col items-center rounded-xl p-1 transition ${
                          p.id === pose ? 'bg-w-primary/10 ring-2 ring-w-primary' : 'bg-w-chip ring-1 ring-black/5'
                        }`}
                      >
                        {poseThumbs[p.id] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={poseThumbs[p.id]} alt="" className="h-14 w-14" />
                        ) : (
                          <span className="h-14 w-14" />
                        )}
                        <span className={`text-[10px] ${p.id === pose ? 'font-bold text-w-primary' : 'text-w-ink/70'}`}>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!isFree && (
                <div className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-xs font-medium text-w-ink/70">{selfie ? brand.selfie.colorLabel : 'สีพื้น'}</span>
                  <div className="flex flex-1 justify-between">
                    {WALL_COLORS.map((c) => (
                      <button
                        key={c.id}
                        aria-label={c.label}
                        onClick={() => setColorId(c.id)}
                        className={`h-8 w-8 rounded-full shadow-sm ring-offset-2 ring-offset-w-card transition ${
                          c.id === colorId ? 'scale-110 ring-2 ring-w-primary' : 'ring-1 ring-black/10'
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
                        b.id === brush ? 'bg-w-primary text-w-on-primary shadow-md' : 'bg-w-chip text-w-ink'
                      }`}
                    >
                      {b.icon}
                    </span>
                    <span className={`text-[10px] ${b.id === brush ? 'font-bold text-w-primary' : 'text-w-ink/70'}`}>{b.label}</span>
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
                      className={`h-7 w-7 shrink-0 rounded-full shadow-sm ring-offset-2 ring-offset-w-card transition ${
                        c === pen && brush !== 'eraser' ? 'scale-110 ring-2 ring-w-primary' : 'ring-1 ring-black/15'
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
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${s === penSize ? 'bg-w-primary' : 'bg-w-chip'}`}
                    >
                      <span
                        className={`rounded-full ${s === penSize ? 'bg-w-on-primary' : 'bg-w-ink'}`}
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
                  className="flex-1 rounded-full border border-w-border bg-white/70 py-2 font-medium disabled:opacity-40"
                >
                  ↶ ย้อนกลับ
                </button>
                <button
                  onClick={() => setStrokes([])}
                  disabled={!strokes.length}
                  className="flex-1 rounded-full border border-w-border bg-white/70 py-2 font-medium disabled:opacity-40"
                >
                  🗑 ล้างทั้งหมด
                </button>
              </div>
            </div>

            {/* the guest's typed wish: shown under the drawing on the wall and on the story image */}
            <label className={`${card} block px-4 pb-2 pt-3`}>
              <span className="flex items-center justify-between text-sm font-semibold">
                <span>💌 พิมพ์คำอวยพรสั้น ๆ <span className="text-xs font-normal text-w-ink/50">(ไม่เกิน 2 บรรทัด)</span></span>
                <span className={`text-xs font-normal ${Array.from(message).length >= MAX_MESSAGE_LENGTH ? 'text-w-accent' : 'text-w-ink/50'}`}>
                  {Array.from(message).length}/{MAX_MESSAGE_LENGTH}
                </span>
              </span>
              <textarea
                value={message}
                onChange={(e) => setMessage(Array.from(e.target.value.replace(/\n/g, ' ')).slice(0, MAX_MESSAGE_LENGTH).join(''))}
                rows={2}
                placeholder="เช่น ขอให้มีความสุขมาก ๆ 🎄"
                className="mt-1 w-full resize-none bg-transparent text-[16px] leading-snug text-w-ink outline-none placeholder:text-w-ink/40"
              />
            </label>

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              placeholder="👤 ชื่อเล่นของคุณ (ไม่บังคับ)"
              className="rounded-full border border-w-border bg-w-card px-5 py-3 text-w-ink shadow-sm outline-none placeholder:text-w-ink/45 focus:ring-2 focus:ring-w-primary"
            />

            {selfie && (
              <div className={`${card} px-4 py-3 ${consent ? '' : 'ring-2 ring-w-gold2'}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => {
                      setConsent(e.target.checked)
                      if (e.target.checked) setError(null)
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-w-primary"
                  />
                  <span className="text-sm leading-snug">
                    <b>ยินยอมให้แสดงภาพใบหน้าของฉัน</b> พร้อมชื่อและคำอวยพร บนจอ {brand.title.join(' ')} ของ {brand.name}
                  </span>
                </label>
                <details className="mt-2 text-xs leading-relaxed text-w-ink/75">
                  <summary className="cursor-pointer font-medium text-w-primary">อ่านรายละเอียดการใช้ข้อมูล (PDPA)</summary>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    <li>ผู้เก็บข้อมูล: {brand.controller}</li>
                    <li>ข้อมูลที่เก็บ: ภาพที่คุณถ่ายพร้อมสิ่งที่วาด ชื่อเล่น และคำอวยพร (ถ้ากรอก)</li>
                    <li>วัตถุประสงค์: แสดงบนจอกิจกรรม {brand.title.join(' ')} {brand.place} และให้คุณบันทึกรูปไว้แชร์เอง ไม่นำไปใช้โฆษณาหรือส่งต่อให้ผู้อื่น</li>
                    <li>
                      {brand.selfie.staffReview ? 'พนักงานจะตรวจภาพก่อนขึ้นจอ' : 'ภาพขึ้นจอภายในไม่กี่วินาที และพนักงานซ่อนภาพได้ทุกเมื่อ'} ภาพที่ขึ้นจอแล้วเปิดดูได้ผ่านลิงก์ของหน้าจอ Wish Wall ด้วย
                    </li>
                    <li>ระยะเวลาเก็บ: ลบอัตโนมัติภายใน {SELFIE_RETENTION_DAYS} วัน</li>
                    <li>สิทธิ์ของคุณ: ถอนความยินยอม หรือขอให้ลบภาพได้ทุกเมื่อ แจ้งพนักงาน{brand.place}ได้เลย</li>
                    <li>ถ้าในรูปมีผู้อื่นหรือเด็ก กรุณาขออนุญาตเจ้าของภาพหรือผู้ปกครองก่อนส่ง</li>
                  </ul>
                </details>
              </div>
            )}

            {error && <p className="rounded-2xl bg-w-accent/10 px-3 py-2 text-center text-sm font-medium text-w-error">{error}</p>}

            <button
              onClick={send}
              disabled={sending || waitSeconds > 0 || (selfie && !consent)}
              className="mt-auto rounded-full bg-gradient-to-b from-w-btn-from to-w-btn-to py-4 text-lg font-bold text-w-on-primary shadow-[0_10px_24px_-8px_rgb(var(--w-btn-from)/.8)] transition active:scale-[.98] disabled:opacity-60"
            >
              {sending ? 'กำลังส่ง…' : waitSeconds > 0 ? `ส่งได้อีกครั้งใน ${waitSeconds} วิ` : 'ส่งขึ้นจอ ✨'}
            </button>
          </section>
        )}

        {step === 'sent' && (
          <section className="flex flex-1 flex-col items-center gap-4 text-center">
            <div className={`${card} relative w-full p-5`}>
              {brand.mascot && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brand.mascot.cheer} alt="" className="pointer-events-none absolute -right-2 -top-10 w-24 drop-shadow-md" />
              )}
              <div className="mx-auto w-44 rounded-[22px] bg-w-canvas p-3" style={{ boxShadow: 'inset 0 0 0 2px rgb(var(--w-gold2) / .55)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {preview && <img src={preview} alt="ภาพที่คุณวาด" className="w-full animate-[bounce_2s_ease-in-out_infinite]" />}
              </div>
              {sentMessage && <p className="mt-3 text-base font-semibold text-w-ink">“{sentMessage}”</p>}
              <h2 className="mt-3 text-2xl font-bold text-w-primary">ส่งแล้ว! 🎉</h2>
              {result?.status === 'pending' ? (
                <p className="mt-1 text-w-ink/80">พนักงานกำลังตรวจภาพ แล้วจะขึ้นจอ{brand.place}เร็ว ๆ นี้</p>
              ) : showsIn > 0 ? (
                <p className="mt-1 text-w-ink/80">
                  ภาพของคุณจะขึ้นจอในอีก <b className="text-w-accent">{showsIn}</b> วินาที มองที่จอได้เลย
                </p>
              ) : (
                <p className="mt-1 text-w-ink/80">ภาพของคุณขึ้นจอแล้ว มองหาบนจอ{brand.place}ได้เลย ✨</p>
              )}
            </div>

            {result?.status === 'scheduled' && (
              <div className="w-full">
                <button
                  onClick={burstOnWall}
                  disabled={burstReadyIn > 0 || burstWait > 0}
                  className={`w-full rounded-full bg-gradient-to-b py-3.5 text-base font-bold shadow-[0_10px_24px_-10px_rgb(var(--w-gold-text)/.9)] transition active:scale-[.97] disabled:opacity-60 ${brand.id === 'hibi' ? 'from-w-title-mid to-w-gold3 text-w-canvas' : 'from-w-title-mid to-w-title-to text-w-ink'}`}
                >
                  {burstReadyIn > 0
                    ? `💥 ระเบิดรูปบนจอ (พร้อมใน ${burstReadyIn} วิ)`
                    : burstWait > 0
                      ? `💥 ระเบิดอีกครั้งได้ใน ${burstWait} วิ`
                      : '💥 ระเบิดรูปของฉันบนจอ!'}
                </button>
                <p className="mt-1.5 text-xs text-w-ink/70">
                  {burstNote || 'กดแล้วรูปบนจอจะแตกเป็นกากเพชร เขียนคำอวยพรของคุณ'}
                </p>
              </div>
            )}

            <button
              onClick={shareStory}
              disabled={sharing}
              className="w-full rounded-full bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] py-3.5 text-base font-bold text-white shadow-lg transition active:scale-[.98] disabled:opacity-60"
            >
              {sharing ? 'กำลังสร้างรูป…' : '📸 แชร์ลง IG Story'}
            </button>
            <p className="-mt-2 text-xs text-w-ink/60">
              แท็ก {process.env.NEXT_PUBLIC_WALL_HASHTAG || brand.hashtag} ให้เราเห็นด้วยนะ {brand.id === 'hibi' ? '💚' : '💖'}
            </p>

            {reward && (
              <div className="w-full rounded-[22px] border-2 border-dashed border-w-gold3 bg-w-card/90 p-4">
                <p className="text-sm font-semibold text-w-gold-text">🎁 ของขวัญจาก {brand.shortName}</p>
                <p className="mt-1 font-semibold">{reward}</p>
              </div>
            )}

            <button
              onClick={restart}
              className="rounded-full border border-w-border bg-w-card/90 px-6 py-3 text-sm font-medium shadow-sm"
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
            <a href={story.url} download={`${brand.id}-wish-wall.png`} className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-w-ink">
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
