import { NextRequest, NextResponse } from 'next/server'
import { BURST_COOLDOWN_SECONDS, requestBurst } from '@/lib/wall/store'

export const dynamic = 'force-dynamic'

// POST /api/wall/:id/burst  (header x-wall-device) → the wall bursts this drawing into glitter
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const device = req.headers.get('x-wall-device') || ''
  if (!/^[a-z0-9-]{8,64}$/i.test(device)) return NextResponse.json({ error: 'not allowed' }, { status: 403 })
  try {
    const wait = await requestBurst(id, device)
    if (wait < 0) return NextResponse.json({ error: 'not allowed' }, { status: 403 })
    if (wait > 0) return NextResponse.json({ error: 'too soon', retryAfter: wait }, { status: 429, headers: { 'Retry-After': String(wait) } })
    return NextResponse.json({ ok: true, cooldownSeconds: BURST_COOLDOWN_SECONDS })
  } catch (err) {
    console.error('[wall] burst failed', err)
    return NextResponse.json({ error: 'storage unavailable' }, { status: 503 })
  }
}
