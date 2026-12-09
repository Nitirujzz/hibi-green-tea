import type { Metadata } from 'next'
import './globals.css'
import { brand } from '@/lib/wall/brand'

export const metadata: Metadata = {
  title: `${brand.name} · Christmas Wish Wall`,
  description: `วาดรูป เขียนคำอวยพร แล้วส่งขึ้นจอ${brand.place} ${brand.name}`,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body className="bg-white text-gray-900 antialiased">{children}</body>
    </html>
  )
}
