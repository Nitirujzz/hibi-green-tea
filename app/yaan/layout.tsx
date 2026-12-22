import type { Metadata, Viewport } from 'next'
import { Anuphan, Mitr } from 'next/font/google'
import './yaan.css'

const body = Anuphan({ subsets: ['thai', 'latin'], weight: ['400', '500', '600'], variable: '--yaan-body' })
const head = Mitr({ subsets: ['thai', 'latin'], weight: ['600'], variable: '--yaan-head' })

export const metadata: Metadata = {
  title: 'YaanPass สามย่าน',
  description: 'กินร้านหนึ่ง ได้สิทธิ์ไปลองอีกร้านในย่าน',
  robots: { index: false },
}
export const viewport: Viewport = { themeColor: '#1f4d34' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`yaan ${body.variable} ${head.variable}`}>{children}</div>
}
