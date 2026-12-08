import { NextRequest, NextResponse } from 'next/server'
import { applyStaffAction, type StaffAction } from '@/lib/wall/store'
import { isStaff } from '@/lib/wall/staff-auth'

const ACTIONS: StaffAction[] = ['approve', 'hide', 'restore']

// PATCH /api/wall/:id  { action: approve | hide | restore }  (header x-wall-key)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isStaff(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  const body = (await req.json().catch(() => ({}))) as { action?: string }
  const action = body.action as StaffAction
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: 'invalid action' }, { status: 400 })
  const ok = await applyStaffAction(id, action)
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 })
}

// DELETE /api/wall/:id  (header x-wall-key) → hide (kept for the wall's staff mode)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isStaff(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const { id } = await params
  const ok = await applyStaffAction(id, 'hide')
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 })
}
