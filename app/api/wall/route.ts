import { NextRequest, NextResponse } from 'next/server'
import { createDrawing, listDrawings, listHiddenIds } from '@/lib/wall/store'
import {
  isValidColor,
  isValidShape,
  MAX_IMAGE_BYTES,
  MAX_NAME_LENGTH,
} from '@/lib/wall/shapes'

export const dynamic = 'force-dynamic'

// GET /api/wall?since=<ISO date>  → new drawings for the wall screen
export async function GET(req: NextRequest) {
  const sinceParam = req.nextUrl.searchParams.get('since')
  const since = sinceParam ? new Date(sinceParam) : null
  if (since && Number.isNaN(since.getTime())) {
    return NextResponse.json({ error: 'invalid since' }, { status: 400 })
  }
  const [drawings, hiddenIds] = await Promise.all([
    listDrawings(since, since ? 30 : 80),
    listHiddenIds(50),
  ])
  return NextResponse.json({ drawings, hiddenIds })
}

// POST /api/wall  { shape, color, image, name? } → saves a visitor's drawing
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
  const rawName = typeof body.name === 'string' ? body.name.trim() : ''
  const name = rawName ? rawName.slice(0, MAX_NAME_LENGTH) : null

  if (!isValidShape(shape) || !isValidColor(color, shape)) {
    return NextResponse.json({ error: 'invalid shape or color' }, { status: 400 })
  }
  if (!image.startsWith('data:image/png;base64,') || image.length > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'invalid image' }, { status: 400 })
  }

  const drawing = await createDrawing({ shape, color, image, name })
  return NextResponse.json({ drawing }, { status: 201 })
}
