// In-page stand-in for the Wish Wall server (/api/wall), so the phone and the wall
// work together in one page with no backend. Same request and response shapes as the real API.

type Row = {
  id: string
  shape: string
  color: string
  name: string | null
  message: string | null
  imageUrl: string
  visibleAt: string
  device: string | null
}

const HOLD_S = 10 // a drawing shows on the wall 10 s after it is sent (as on the real site)
const COOLDOWN_S = 10
const BURST_COOLDOWN_S = 12
const rows: Row[] = []
const bursts: { id: string; at: string }[] = []
const nextSend = new Map<string, number>()
const nextBurst = new Map<string, number>()
const listeners = new Set<(event: string, payload: Record<string, unknown>) => void>()

export function onWallEvent(fn: (event: string, payload: Record<string, unknown>) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** A few drawings already on the wall, so the demo does not start empty. */
export function seed(items: { shape: string; color: string; name: string | null; message: string | null; imageUrl: string }[]) {
  const t = Date.now() - (items.length + 60) * 1000 // all already up when the page opens
  items.forEach((it, i) => rows.push({ ...it, id: `seed-${i}`, visibleAt: new Date(t + i * 1000).toISOString(), device: null }))
}

async function handle(url: URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  const device = headers.get('x-wall-device')
  const now = Date.now()

  const burstMatch = /^\/api\/wall\/([^/]+)\/burst$/.exec(url.pathname)
  if (burstMatch && method === 'POST') {
    const id = decodeURIComponent(burstMatch[1])
    const row = rows.find((r) => r.id === id)
    if (!row || !device || row.device !== device) return json({ error: 'not allowed' }, 403)
    const wait = Math.ceil(((nextBurst.get(id) ?? 0) - now) / 1000)
    if (wait > 0) return json({ error: 'too soon', retryAfter: wait }, 429)
    nextBurst.set(id, now + BURST_COOLDOWN_S * 1000)
    const at = new Date().toISOString()
    bursts.push({ id, at })
    setTimeout(() => listeners.forEach((fn) => fn('burst', { id, at })), 50)
    return json({ ok: true, cooldownSeconds: BURST_COOLDOWN_S })
  }

  if (url.pathname === '/api/wall' && method === 'GET') {
    const sinceParam = url.searchParams.get('since')
    const since = sinceParam ? Date.parse(sinceParam) : null
    const nowIso = new Date().toISOString()
    const visible = rows
      .filter((r) => r.visibleAt <= nowIso && (since === null || Date.parse(r.visibleAt) > since))
      .sort((a, b) => (a.visibleAt < b.visibleAt ? -1 : 1))
      .map(({ device: _d, ...r }) => r)
    return json({
      drawings: visible,
      hiddenIds: [],
      total: since === null ? visible.length : null,
      bursts: bursts.filter((b) => now - Date.parse(b.at) < 60_000),
    })
  }

  if (url.pathname === '/api/wall' && method === 'POST') {
    const body = JSON.parse(String(init.body || '{}'))
    if (body.shape === 'selfie' && body.consent !== true) return json({ error: 'consent required' }, 400)
    const key = device || 'anon'
    const wait = Math.ceil(((nextSend.get(key) ?? 0) - now) / 1000)
    if (wait > 0) return json({ error: 'too many', retryAfter: wait }, 429)
    nextSend.set(key, now + COOLDOWN_S * 1000)
    const clean = (v: unknown, max: number) =>
      typeof v === 'string' && v.trim() ? Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, max).join('') : null
    const row: Row = {
      id: `demo-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      shape: String(body.shape),
      color: String(body.color),
      name: clean(body.name, 24),
      message: clean(body.message, 40),
      imageUrl: String(body.image),
      visibleAt: new Date(now + HOLD_S * 1000).toISOString(),
      device,
    }
    rows.push(row)
    // In this demo a selfie goes up by itself; on the real site staff approve it first.
    return json(
      { drawing: { id: row.id, imageUrl: row.imageUrl }, status: 'scheduled', showsInSeconds: HOLD_S, cooldownSeconds: COOLDOWN_S },
      201
    )
  }

  return json({ error: 'not found' }, 404)
}

export function installMockApi() {
  const realFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, window.location.href)
    if (url.pathname.startsWith('/api/wall') || raw.startsWith('/api/wall')) {
      const u = raw.startsWith('/api/') ? new URL(raw, 'http://demo.local') : url
      return handle(u, init)
    }
    return realFetch(input, init)
  }
}
