// Photo booth: put a guest's shot into the brand's Christmas frame, make an animated GIF of the
// shots, and work out where their face is (from the guide circle they lined up with), so the
// face can go into the selfie mascot.
import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { brand } from './brand'

/** The face guide on the camera preview, in fractions of the photo window (r is of its width). */
export const BOOTH_GUIDE = { cx: 0.5, cy: 0.42, r: 0.24 } as const

/** Longest side of a stored shot, in pixels. */
const SHOT_MAX = 1600

type Box = { x: number; y: number; w: number; h: number }

export function boothWindow(): Box | null {
  const b = brand.booth
  if (!b) return null
  const [W, H] = b.size
  return { x: b.window.x * W, y: b.window.y * H, w: b.window.w * W, h: b.window.h * H }
}

/** The part of a w×h source that fills a box of the given aspect (width / height), centered. */
export function coverRect(w: number, h: number, aspect: number): Box {
  if (w / h > aspect) {
    const cw = h * aspect
    return { x: (w - cw) / 2, y: 0, w: cw, h }
  }
  const ch = w / aspect
  return { x: 0, y: (h - ch) / 2, w, h: ch }
}

/** A camera frame or picked photo as a canvas, mirrored for the front camera. */
export function captureShot(src: CanvasImageSource, w: number, h: number, mirror: boolean) {
  const k = Math.min(1, SHOT_MAX / Math.max(w, h))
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

/** Where the face is in a shot: a square around the guide circle, in the shot's pixels. */
export function faceSquare(shot: HTMLCanvasElement) {
  const win = boothWindow()!
  const r = coverRect(shot.width, shot.height, win.w / win.h)
  return {
    cx: r.x + BOOTH_GUIDE.cx * r.w,
    cy: r.y + BOOTH_GUIDE.cy * r.h,
    side: 2 * BOOTH_GUIDE.r * r.w * 1.12, // a little room around the face
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** One framed photo: the frame art, the shot in its window, and the logo on a pill below it. */
export function composeFramed(frame: HTMLImageElement, logo: HTMLImageElement | null, shot: HTMLCanvasElement, width: number) {
  const b = brand.booth!
  const [W, H] = b.size
  const k = width / W
  const c = document.createElement('canvas')
  c.width = Math.round(W * k)
  c.height = Math.round(H * k)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.scale(k, k)
  ctx.drawImage(frame, 0, 0, W, H)

  const win = boothWindow()!
  const radius = W * 0.025
  // white mat around the photo
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.25)'
  ctx.shadowBlur = W * 0.015
  ctx.fillStyle = '#fffdf6'
  roundedRect(ctx, win.x - W * 0.008, win.y - W * 0.008, win.w + W * 0.016, win.h + W * 0.016, radius + W * 0.008)
  ctx.fill()
  ctx.restore()
  ctx.save()
  roundedRect(ctx, win.x, win.y, win.w, win.h, radius)
  ctx.clip()
  const r = coverRect(shot.width, shot.height, win.w / win.h)
  ctx.drawImage(shot, r.x, r.y, r.w, r.h, win.x, win.y, win.w, win.h)
  ctx.restore()

  if (logo && brand.logo) {
    const lh = H * 0.062
    const lw = (lh * brand.logo.width) / brand.logo.height
    const ph = lh + H * 0.018
    const pw = lw + W * 0.05
    const px = (W - pw) / 2
    const py = win.y + win.h - ph / 2
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.2)'
    ctx.shadowBlur = W * 0.012
    ctx.fillStyle = '#fffdf6'
    roundedRect(ctx, px, py, pw, ph, ph / 2)
    ctx.fill()
    ctx.restore()
    ctx.drawImage(logo, px + (pw - lw) / 2, py + (ph - lh) / 2, lw, lh)
  }
  return c
}

/** An animated GIF that loops through the framed shots. */
export function makeGif(frames: HTMLCanvasElement[], delayMs: number) {
  const gif = GIFEncoder()
  for (const f of frames) {
    const { data } = f.getContext('2d')!.getImageData(0, 0, f.width, f.height)
    const palette = quantize(data, 256)
    gif.writeFrame(applyPalette(data, palette), f.width, f.height, { palette, delay: delayMs, repeat: 0 })
  }
  gif.finish()
  const bytes = gif.bytes()
  return new Blob([bytes.slice().buffer], { type: 'image/gif' })
}

export function canvasBlob(c: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality))
}

/**
 * Saves a file on the guest's phone: the share sheet where it can take files (iPhone: "Save Image"
 * keeps a GIF animated), else a download. Returns false when neither worked.
 */
export async function saveFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type })
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return true
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') return true // they closed the sheet themselves
  }
  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    return true
  } catch {
    return false
  }
}
