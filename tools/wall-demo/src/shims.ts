// Stand-ins for modules that need Next.js or a network in the real app.
import { onWallEvent } from './mock'

// next/font: the demo loads Fredoka and Mali from Google Fonts and sets the CSS variables itself
export const displayFont = { variable: '', className: '', style: { fontFamily: "'Fredoka', sans-serif" } }
export const thaiFont = { variable: '', className: '', style: { fontFamily: "'Mali', sans-serif" } }

// Supabase Realtime: events come from the in-page mock server
export const WALL_CHANNEL = 'demo-wall'
export function listenWallChannel(onEvent: (event: string, payload: Record<string, unknown>) => void) {
  const off = onWallEvent(onEvent)
  return () => {
    off()
  }
}
