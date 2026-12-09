// Tiny Supabase Realtime (broadcast) listener for the wall screen, without the SDK.
// The server sends "burst" events on the brand's public channel (e.g. "hibi-wall") the moment a guest
// presses the button, so the wall reacts at once instead of waiting for its next poll.

import { brand } from './brand'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://abogzlkjdwhxjvzxemvd.supabase.co'
// Publishable key: made to be public (it can do only what Row Level Security allows,
// and the Wish Wall table has no public policies).
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_wvpQVfC5JlR7T9rHUcd4Rg_327TVSEw'
// One channel per brand, so two sites on the same Supabase project never see each other's events
export const WALL_CHANNEL = `${brand.id}-wall`

export function listenWallChannel(onEvent: (event: string, payload: Record<string, unknown>) => void) {
  let ws: WebSocket | null = null
  let heartbeat: ReturnType<typeof setInterval> | null = null
  let retry: ReturnType<typeof setTimeout> | null = null
  let delay = 1000
  let stopped = false
  let ref = 0
  const topic = `realtime:${WALL_CHANNEL}`
  const send = (msg: object) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ ...msg, ref: String(++ref) }))

  function connect() {
    if (stopped) return
    const url = `${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(PUBLISHABLE_KEY)}&vsn=1.0.0`
    try {
      ws = new WebSocket(url)
    } catch {
      return schedule()
    }
    ws.onopen = () => {
      delay = 1000
      send({ topic, event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [], private: false } } })
      heartbeat = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {} }), 25_000)
    }
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(String(e.data))
        if (msg.topic === topic && msg.event === 'broadcast' && msg.payload?.event) onEvent(msg.payload.event, msg.payload.payload ?? {})
      } catch {
        // ignore anything unexpected
      }
    }
    ws.onclose = () => {
      if (heartbeat) clearInterval(heartbeat)
      heartbeat = null
      schedule()
    }
    ws.onerror = () => ws?.close()
  }
  function schedule() {
    if (stopped || retry) return
    retry = setTimeout(() => {
      retry = null
      connect()
    }, delay)
    delay = Math.min(30_000, delay * 2)
  }
  connect()
  return () => {
    stopped = true
    if (retry) clearTimeout(retry)
    if (heartbeat) clearInterval(heartbeat)
    ws?.close()
  }
}
