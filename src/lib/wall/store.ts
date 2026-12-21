// Storage for Wish Wall drawings.
//
// With SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY set, drawings live in Supabase:
// the image goes to the brand's public Storage bucket (e.g. "hibi-wall") and a row goes to
// the brand's table (e.g. public.hibi_wall_drawings); see brand.ts and docs/wish-wall.md for the SQL.
// Without them, drawings are kept in memory so the activity can be tried locally.
//
// Moderation (WALL_MODERATION):
//   "delay"   (default) a drawing waits WALL_HOLD_SECONDS (default: the brand's holdSeconds,
//             0 for Hibi so drawings go up at once) before it appears on the wall;
//             staff can hide it during that time or later.
//   "approve" a drawing waits until staff approve it.
//
// Selfies (drawings with the guest's photo) wait for staff approval when the brand's
// selfie.staffReview is on or WALL_PHOTO_MODERATION=approve (Hibi: no approval), and are deleted after WALL_PHOTO_RETENTION_DAYS (default 30)
// by deleteExpiredPhotos(). The guest's PDPA consent time and text version are stored with them.

import { brand } from './brand'
import { WALL_CHANNEL } from './realtime'
import { createHash, randomUUID } from 'node:crypto'

export type DrawingStatus = 'pending' | 'approved' | 'hidden'

export type WallDrawingRecord = {
  id: string
  shape: string
  color: string
  imageUrl: string
  name: string | null
  message: string | null
  visibleAt: string | null
}

export type StaffDrawingRecord = WallDrawingRecord & {
  status: DrawingStatus
  createdAt: string
  hasPhoto: boolean
}

export type NewDrawing = {
  shape: string
  color: string
  image: Buffer
  imageType: 'image/png' | 'image/webp'
  /** The guest's photo is in the image (selfie bauble). */
  hasPhoto: boolean
  /** When the guest ticked the PDPA consent, and which consent text it was. */
  consentAt: string | null
  consentVersion: string | null
  name: string | null
  message: string | null
  deviceId: string | null
  ipHash: string | null
}

export type StaffAction = 'approve' | 'hide' | 'restore'

const BUCKET = brand.bucket
const TABLE = brand.table

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
export const usingSupabase = Boolean(SUPABASE_URL && SERVICE_KEY)

export const moderation = {
  mode: (process.env.WALL_MODERATION === 'approve' ? 'approve' : 'delay') as 'approve' | 'delay',
  holdSeconds: clampInt(process.env.WALL_HOLD_SECONDS, brand.holdSeconds, 0, 600),
  /** One drawing per device every N seconds. */
  deviceCooldownSeconds: clampInt(process.env.WALL_COOLDOWN_SECONDS, 10, 0, 3600),
  /** At most N drawings per minute from one IP (a shop Wi-Fi shares one IP, so keep it generous). */
  ipPerMinute: clampInt(process.env.WALL_IP_LIMIT_PER_MIN, 20, 1, 1000),
  /** Selfies wait for staff approval when "approve"; the default follows the brand (selfie.staffReview). */
  photoMode: (process.env.WALL_PHOTO_MODERATION === 'delay' || process.env.WALL_PHOTO_MODERATION === 'approve'
    ? process.env.WALL_PHOTO_MODERATION
    : brand.selfie.staffReview
      ? 'approve'
      : 'delay') as 'approve' | 'delay',
  /** Selfies are deleted this many days after they were sent. */
  photoRetentionDays: clampInt(process.env.WALL_PHOTO_RETENTION_DAYS, 30, 1, 365),
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number) {
  const n = raw === undefined || raw === '' ? NaN : Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

export function hashIp(ip: string) {
  return createHash('sha256')
    .update(`${process.env.WALL_ADMIN_KEY || 'hibi-wall'}:${ip}`)
    .digest('hex')
    .slice(0, 32)
}

/* ------------------------------------------------------------------ */
/* Supabase REST helpers (no extra dependency)                         */
/* ------------------------------------------------------------------ */

type Row = {
  id: string
  shape: string
  color: string
  name: string | null
  message: string | null
  image_path: string
  status: DrawingStatus
  visible_at: string | null
  created_at: string
  has_photo: boolean
}

const ROW_COLUMNS = 'id,shape,color,name,message,image_path,status,visible_at,created_at,has_photo'

function headers(extra: Record<string, string> = {}) {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    ...extra,
  }
}

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: headers({ 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) }),
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Supabase ${init.method || 'GET'} ${path.split('?')[0]} failed: ${res.status} ${await res.text()}`)
  }
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

function publicUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`
}

function fromRow(row: Row): StaffDrawingRecord {
  return {
    id: row.id,
    shape: row.shape,
    color: row.color,
    name: row.name,
    message: row.message,
    imageUrl: publicUrl(row.image_path),
    visibleAt: row.visible_at,
    status: row.status,
    createdAt: row.created_at,
    hasPhoto: Boolean(row.has_photo),
  }
}

function toPublic(r: StaffDrawingRecord): WallDrawingRecord {
  return { id: r.id, shape: r.shape, color: r.color, name: r.name, message: r.message, imageUrl: r.imageUrl, visibleAt: r.visibleAt }
}

/* ------------------------------------------------------------------ */
/* Memory fallback                                                     */
/* ------------------------------------------------------------------ */

type MemoryRow = StaffDrawingRecord & { deviceId: string | null; ipHash: string | null; reviewedAt: string | null; burstAt?: string | null }
const memory = globalThis as unknown as { __wallRows?: MemoryRow[] }
function memoryRows() {
  if (!memory.__wallRows) memory.__wallRows = []
  return memory.__wallRows
}
const MEMORY_MAX = 150

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Drawings that are on the wall now, oldest first.
 * With `since`, only those that became visible after it (for polling);
 * without, the latest `limit` (the wall keeps them as a pool to rotate through).
 */
export async function listVisible(since: Date | null, limit: number): Promise<WallDrawingRecord[]> {
  const now = new Date().toISOString()
  if (usingSupabase) {
    const q = new URLSearchParams({ select: ROW_COLUMNS, status: 'eq.approved', order: 'visible_at.desc', limit: String(limit) })
    q.append('visible_at', `lte.${now}`)
    if (since) q.append('visible_at', `gt.${since.toISOString()}`)
    const rows = await rest<Row[]>(`${TABLE}?${q}`)
    return rows.reverse().map(fromRow).map(toPublic)
  }
  return memoryRows()
    .filter((r) => r.status === 'approved' && r.visibleAt && r.visibleAt <= now && (!since || new Date(r.visibleAt) > since))
    .sort((a, b) => (a.visibleAt! < b.visibleAt! ? -1 : 1))
    .slice(-limit)
    .map(toPublic)
}

/** How many drawings are on the wall in total (for the counter on screen). */
export async function countVisible(): Promise<number> {
  const now = new Date().toISOString()
  if (usingSupabase) {
    const q = new URLSearchParams({ select: 'id', status: 'eq.approved' })
    q.append('visible_at', `lte.${now}`)
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?${q}`, {
      method: 'HEAD',
      headers: headers({ Prefer: 'count=exact', Range: '0-0' }),
      cache: 'no-store',
    })
    const total = Number(res.headers.get('content-range')?.split('/')[1])
    return Number.isFinite(total) ? total : 0
  }
  return memoryRows().filter((r) => r.status === 'approved' && r.visibleAt && r.visibleAt <= now).length
}

/** IDs staff hid recently, so open wall screens can take them down. */
export async function listHiddenIds(limit: number): Promise<string[]> {
  if (usingSupabase) {
    const q = new URLSearchParams({ select: 'id', status: 'eq.hidden', order: 'reviewed_at.desc.nullslast', limit: String(limit) })
    const rows = await rest<{ id: string }[]>(`${TABLE}?${q}`)
    return rows.map((r) => r.id)
  }
  return memoryRows()
    .filter((r) => r.status === 'hidden')
    .sort((a, b) => ((a.reviewedAt || '') < (b.reviewedAt || '') ? 1 : -1))
    .slice(0, limit)
    .map((r) => r.id)
}

/**
 * Seconds the sender has to wait before sending again, or 0 if allowed.
 * Checks the per-device cooldown and the per-IP limit.
 */
export async function retryAfterSeconds(deviceId: string | null, ipHash: string | null): Promise<number> {
  const nowMs = Date.now()
  const { deviceCooldownSeconds: cool, ipPerMinute } = moderation
  if (usingSupabase) {
    if (deviceId && cool > 0) {
      const since = new Date(nowMs - cool * 1000).toISOString()
      const q = new URLSearchParams({ select: 'created_at', device_id: `eq.${deviceId}`, created_at: `gt.${since}`, order: 'created_at.desc', limit: '1' })
      const rows = await rest<{ created_at: string }[]>(`${TABLE}?${q}`)
      if (rows.length) return Math.max(1, Math.ceil((new Date(rows[0].created_at).getTime() + cool * 1000 - nowMs) / 1000))
    }
    if (ipHash) {
      const since = new Date(nowMs - 60_000).toISOString()
      const q = new URLSearchParams({ select: 'created_at', ip_hash: `eq.${ipHash}`, created_at: `gt.${since}`, order: 'created_at.asc', limit: String(ipPerMinute) })
      const rows = await rest<{ created_at: string }[]>(`${TABLE}?${q}`)
      if (rows.length >= ipPerMinute) return Math.max(1, Math.ceil((new Date(rows[0].created_at).getTime() + 60_000 - nowMs) / 1000))
    }
    return 0
  }
  const rows = memoryRows()
  if (deviceId && cool > 0) {
    const last = rows.filter((r) => r.deviceId === deviceId).at(-1)
    if (last) {
      const wait = new Date(last.createdAt).getTime() + cool * 1000 - nowMs
      if (wait > 0) return Math.ceil(wait / 1000)
    }
  }
  if (ipHash) {
    const recent = rows.filter((r) => r.ipHash === ipHash && nowMs - new Date(r.createdAt).getTime() < 60_000)
    if (recent.length >= ipPerMinute) return Math.max(1, Math.ceil((new Date(recent[0].createdAt).getTime() + 60_000 - nowMs) / 1000))
  }
  return 0
}

/** Saves a drawing. It shows on the wall after the hold time, or after staff approve it. */
export async function createDrawing(input: NewDrawing): Promise<StaffDrawingRecord> {
  const now = Date.now()
  const needsApproval = moderation.mode === 'approve' || (input.hasPhoto && moderation.photoMode === 'approve')
  const status: DrawingStatus = needsApproval ? 'pending' : 'approved'
  const visibleAt = status === 'approved' ? new Date(now + moderation.holdSeconds * 1000).toISOString() : null

  if (usingSupabase) {
    const id = randomUUID()
    const ext = input.imageType === 'image/webp' ? 'webp' : 'png'
    const path = `${new Date(now).toISOString().slice(0, 10)}/${id}.${ext}`
    const up = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: 'POST',
      headers: headers({ 'Content-Type': input.imageType, 'cache-control': 'max-age=31536000', 'x-upsert': 'false' }),
      body: new Uint8Array(input.image),
    })
    if (!up.ok) throw new Error(`Supabase upload failed: ${up.status} ${await up.text()}`)
    const rows = await rest<Row[]>(`${TABLE}?select=${ROW_COLUMNS}`, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id,
        shape: input.shape,
        color: input.color,
        name: input.name,
        message: input.message,
        image_path: path,
        status,
        visible_at: visibleAt,
        device_id: input.deviceId,
        ip_hash: input.ipHash,
        has_photo: input.hasPhoto,
        consent_at: input.consentAt,
        consent_version: input.consentVersion,
      }),
    })
    return fromRow(rows[0])
  }

  const row: MemoryRow = {
    id: `mem_${now}_${Math.random().toString(36).slice(2, 8)}`,
    shape: input.shape,
    color: input.color,
    name: input.name,
    message: input.message,
    imageUrl: `data:${input.imageType};base64,${input.image.toString('base64')}`,
    status,
    visibleAt,
    createdAt: new Date(now).toISOString(),
    deviceId: input.deviceId,
    ipHash: input.ipHash,
    reviewedAt: null,
    hasPhoto: input.hasPhoto,
  }
  const rows = memoryRows()
  rows.push(row)
  if (rows.length > MEMORY_MAX) rows.splice(0, rows.length - MEMORY_MAX)
  return row
}

/** A guest can burst their own drawing on the wall at most once every this many seconds. */
export const BURST_COOLDOWN_SECONDS = 12
/** Wall screens act on burst requests made within this many seconds. */
const BURST_WINDOW_SECONDS = 20

/**
 * The guest asks the wall to burst their drawing into glitter.
 * Only the phone that sent the drawing (same device id) may do it, only once the drawing
 * is on the wall, and at most once every BURST_COOLDOWN_SECONDS.
 * Returns 0 when accepted, seconds to wait when too soon, or -1 when not allowed.
 */
export async function requestBurst(id: string, deviceId: string): Promise<number> {
  const nowMs = Date.now()
  const now = new Date(nowMs).toISOString()
  const cutoff = new Date(nowMs - BURST_COOLDOWN_SECONDS * 1000).toISOString()
  if (usingSupabase) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return -1
    const q = new URLSearchParams({ id: `eq.${id}`, device_id: `eq.${deviceId}`, status: 'eq.approved', select: 'id' })
    q.append('visible_at', `lte.${now}`)
    q.append('or', `(burst_at.is.null,burst_at.lt.${cutoff})`)
    const rows = await rest<{ id: string }[]>(`${TABLE}?${q}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ burst_at: now }),
    })
    if (rows.length) {
      await broadcastBurst(id, now)
      return 0
    }
    // not updated: say how long to wait if it is only the cooldown
    const check = new URLSearchParams({ id: `eq.${id}`, device_id: `eq.${deviceId}`, status: 'eq.approved', select: 'burst_at' })
    const found = await rest<{ burst_at: string | null }[]>(`${TABLE}?${check}`)
    if (found[0]?.burst_at && found[0].burst_at >= cutoff) {
      return Math.max(1, Math.ceil((new Date(found[0].burst_at).getTime() + BURST_COOLDOWN_SECONDS * 1000 - nowMs) / 1000))
    }
    return -1
  }
  const row = memoryRows().find((r) => r.id === id && r.deviceId === deviceId && r.status === 'approved')
  if (!row || !row.visibleAt || row.visibleAt > now) return -1
  if (row.burstAt && row.burstAt >= cutoff) {
    return Math.max(1, Math.ceil((new Date(row.burstAt).getTime() + BURST_COOLDOWN_SECONDS * 1000 - nowMs) / 1000))
  }
  row.burstAt = now
  return 0
}

/** Tells open wall screens at once (Supabase Realtime broadcast); polling still catches it if this fails. */
async function broadcastBurst(id: string, at: string) {
  try {
    const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ messages: [{ topic: WALL_CHANNEL, event: 'burst', payload: { id, at }, private: false }] }),
      cache: 'no-store',
    })
    if (!res.ok) console.error('[wall] burst broadcast failed', res.status, await res.text())
  } catch (err) {
    console.error('[wall] burst broadcast failed', err)
  }
}

/** Burst requests from the last few seconds, for open wall screens to play. */
export async function listRecentBursts(): Promise<{ id: string; at: string }[]> {
  const since = new Date(Date.now() - BURST_WINDOW_SECONDS * 1000).toISOString()
  if (usingSupabase) {
    const q = new URLSearchParams({ select: 'id,burst_at', burst_at: `gt.${since}`, status: 'eq.approved', order: 'burst_at.asc', limit: '30' })
    const rows = await rest<{ id: string; burst_at: string }[]>(`${TABLE}?${q}`)
    return rows.map((r) => ({ id: r.id, at: r.burst_at }))
  }
  return memoryRows()
    .filter((r) => r.status === 'approved' && r.burstAt && r.burstAt > since)
    .map((r) => ({ id: r.id, at: r.burstAt! }))
}

/** Latest drawings with their status, for the staff page. */
export async function listForStaff(limit: number): Promise<StaffDrawingRecord[]> {
  if (usingSupabase) {
    const q = new URLSearchParams({ select: ROW_COLUMNS, order: 'created_at.desc', limit: String(limit) })
    const rows = await rest<Row[]>(`${TABLE}?${q}`)
    return rows.map(fromRow)
  }
  return memoryRows()
    .slice(-limit)
    .reverse()
    .map(({ deviceId: _d, ipHash: _i, reviewedAt: _r, burstAt: _b, ...r }) => r)
}

/**
 * approve: show now (a pending drawing, or one still in its hold time)
 * hide:    take it off the wall
 * restore: put a hidden drawing back, shown now
 */
export async function applyStaffAction(id: string, action: StaffAction) {
  const now = new Date().toISOString()
  const patch =
    action === 'hide'
      ? { status: 'hidden' as const, reviewed_at: now }
      : { status: 'approved' as const, visible_at: now, reviewed_at: now }

  if (usingSupabase) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return false
    // "approve" only touches drawings not yet on the wall, so it never re-announces one
    const onlyWaiting = action === 'approve' ? `&or=(status.eq.pending,visible_at.gt.${encodeURIComponent(now)})` : ''
    const rows = await rest<{ id: string }[]>(`${TABLE}?id=eq.${id}${onlyWaiting}&select=id`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(patch),
    })
    return rows.length > 0
  }
  const row = memoryRows().find((r) => r.id === id)
  if (!row) return false
  if (action === 'approve' && row.status === 'approved' && row.visibleAt && row.visibleAt <= now) return true
  row.status = patch.status
  row.reviewedAt = now
  if (action !== 'hide') row.visibleAt = now
  return true
}

/**
 * Deletes selfies older than the retention period: the image file first, then the row.
 * Returns how many were deleted. Safe to call often; it does nothing when none are due.
 */
export async function deleteExpiredPhotos(): Promise<number> {
  const cutoff = new Date(Date.now() - moderation.photoRetentionDays * 86_400_000).toISOString()
  if (usingSupabase) {
    let deleted = 0
    for (;;) {
      const q = new URLSearchParams({ select: 'id,image_path', has_photo: 'is.true', created_at: `lt.${cutoff}`, order: 'created_at.asc', limit: '100' })
      const rows = await rest<{ id: string; image_path: string }[]>(`${TABLE}?${q}`)
      if (!rows.length) return deleted
      const del = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
        method: 'DELETE',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prefixes: rows.map((r) => r.image_path) }),
      })
      if (!del.ok) throw new Error(`Supabase storage delete failed: ${del.status} ${await del.text()}`)
      await rest(`${TABLE}?id=in.(${rows.map((r) => r.id).join(',')})`, { method: 'DELETE' })
      deleted += rows.length
      if (rows.length < 100) return deleted
    }
  }
  const rows = memoryRows()
  const keep = rows.filter((r) => !(r.hasPhoto && r.createdAt < cutoff))
  const deleted = rows.length - keep.length
  rows.splice(0, rows.length, ...keep)
  return deleted
}

let lastPhotoCleanup = 0
/** Runs deleteExpiredPhotos at most once an hour per server instance; errors are logged, not thrown. */
export function maybeDeleteExpiredPhotos() {
  if (Date.now() - lastPhotoCleanup < 3_600_000) return
  lastPhotoCleanup = Date.now()
  deleteExpiredPhotos()
    .then((n) => n && console.log(`[wall] deleted ${n} expired selfies`))
    .catch((err) => console.error('[wall] selfie cleanup failed', err))
}
