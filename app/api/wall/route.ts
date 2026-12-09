import { NextRequest, NextResponse } from 'next/server'
import {
  countVisible,
  createDrawing,
  hashIp,
  listHiddenIds,
  listRecentBursts,
  listVisible,
  moderation,
  retryAfterSeconds,
} from '@/lib/wall/store'
import {
  isValidColor,
  isValidShape,
  MAX_IMAGE_BYTES,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  SELFIE_CONSENT_VERSION,
  SELFIE_SHAPE_ID,
  WALL_POOL_SIZE,
} from '@/lib/wall/shapes'

export const dynamic = 'force-dynamic'

// GET /api/wall            → the latest drawings (the wall's pool to rotate through)
// GET /api/wall?since=ISO  → drawings that went live after `since` (polling)
export async function GET(req: NextRequest) {
  const sinceParam = req.nextUrl.searchParams.get('since')
  const since = sinceParam ? new Date(sinceParam) : null
  if (since && Number.isNaN(since.getTime())) {
    return NextResponse.json({ error: 'invalid since' }, { status: 400 })
  }
  try {
    const [drawings, hiddenIds, total, bursts] = await Promise.all([
      listVisible(since, since ? 40 : WALL_POOL_SIZE),
      listHiddenIds(60),
      since ? Promise.resolve(null) : countVisible(),
      listRecentBursts(),
    ])
    return NextResponse.json({ drawings, hiddenIds, total, bursts })
  } catch (err) {
    console.error('[wall] GET failed', err)
    return NextResponse.json({ error: 'storage unavailable' }, { status: 503 })
  }
}

function clientIp(req: NextRequest) {
  const fwd = req.headers.get('x-forwarded-for')
  return (fwd ? fwd.split(',')[0] : req.headers.get('x-real-ip') || '').trim() || 'unknown'
}

// Reads a data URL and checks the file signature, so only real PNG or WebP images reach storage
function decodeImage(dataUrl: string): { image: Buffer; imageType: 'image/png' | 'image/webp' } | null {
  if (dataUrl.length > MAX_IMAGE_BYTES) return null
  const m = /^data:(image\/png|image\/webp);base64,/.exec(dataUrl)
  if (!m) return null
  const image = Buffer.from(dataUrl.slice(m[0].length), 'base64')
  if (image.length < 100) return null
  if (m[1] === 'image/png') return image.readUInt32BE(0) === 0x89504e47 ? { image, imageType: 'image/png' } : null
  const isWebp = image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP'
  return isWebp ? { image, imageType: 'image/webp' } : null
}

// POST /api/wall  { shape, color, image, name?, message?, consent? }  header x-wall-device: <random id>
// A selfie (shape "selfie") must carry consent: true, the guest's PDPA consent to show their face.
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const shape = String(body.shape ?? '')
  const color = String(body.color ?? '')
  const image = String(body.image ?? '')
  const rawName = typeof body.name === 'string' ? body.name.replace(/\s+/g, ' ').trim() : ''
  const name = rawName ? Array.from(rawName).slice(0, MAX_NAME_LENGTH).join('') : null
  const rawMessage = typeof body.message === 'string' ? body.message.replace(/\s+/g, ' ').trim() : ''
  const message = rawMessage ? Array.from(rawMessage).slice(0, MAX_MESSAGE_LENGTH).join('') : null
  const device = req.headers.get('x-wall-device') || ''
  const deviceId = /^[a-z0-9-]{8,64}$/i.test(device) ? device : null

  if (!isValidShape(shape) || !isValidColor(color, shape)) {
    return NextResponse.json({ error: 'invalid shape or color' }, { status: 400 })
  }
  const decoded = decodeImage(image)
  if (!decoded) {
    return NextResponse.json({ error: 'invalid image' }, { status: 400 })
  }
  const hasPhoto = shape === SELFIE_SHAPE_ID
  if (hasPhoto && body.consent !== true) {
    return NextResponse.json({ error: 'consent required' }, { status: 400 })
  }

  try {
    const ipHash = hashIp(clientIp(req))
    const wait = await retryAfterSeconds(deviceId, ipHash)
    if (wait > 0) {
      return NextResponse.json(
        { error: 'too many', retryAfter: wait },
        { status: 429, headers: { 'Retry-After': String(wait) } }
      )
    }
    const drawing = await createDrawing({
      shape,
      color,
      ...decoded,
      hasPhoto,
      consentAt: hasPhoto ? new Date().toISOString() : null,
      consentVersion: hasPhoto ? SELFIE_CONSENT_VERSION : null,
      name,
      message,
      deviceId,
      ipHash,
    })
    return NextResponse.json(
      {
        drawing: { id: drawing.id, imageUrl: drawing.imageUrl },
        status: drawing.status === 'pending' ? 'pending' : 'scheduled',
        showsInSeconds: drawing.status === 'pending' ? null : moderation.holdSeconds,
        cooldownSeconds: moderation.deviceCooldownSeconds,
      },
      { status: 201 }
    )
  } catch (err) {
    console.error('[wall] POST failed', err)
    return NextResponse.json({ error: 'storage unavailable' }, { status: 503 })
  }
}
