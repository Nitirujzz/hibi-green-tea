import type { Metadata, Viewport } from 'next'
import '../game/game.css'
import './xmas.css'

const title = 'Hibi & Capy Christmas Piano 🎄 · Hibi Matcha Cafe'
const description = 'เกมเปียโนคริสต์มาสกับ Hibi & Capy — กดโน้ตที่ตกลงมาให้ตรงจังหวะ ทำคะแนนให้ได้ Matcha Maestro!'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title, description,
  openGraph: { title, description, type: 'website', locale: 'th_TH', images: [{ url: '/game/og.jpg', width: 1200, height: 630 }] },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, themeColor: '#12271a' }

export default function XmasLayout({ children }: { children: React.ReactNode }) {
  return <div className="hg xm">{children}</div>
}
