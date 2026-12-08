import { NextRequest, NextResponse } from 'next/server'
import { hideDrawing } from '@/lib/wall/store'

// DELETE /api/wall/:id  (header x-wall-key: WALL_ADMIN_KEY) → staff hides a drawing
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminKey = process.env.WALL_ADMIN_KEY
  if (!adminKey || req.headers.get('x-wall-key') !== adminKey) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  const { id } = await params
  await hideDrawing(id)
  return NextResponse.json({ ok: true })
}
