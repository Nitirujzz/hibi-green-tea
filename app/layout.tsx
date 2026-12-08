import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Hibi Green Tea · Christmas Wish Wall',
  description: 'วาดรูป เขียนคำอวยพร แล้วส่งขึ้นจอในร้าน Hibi Green Tea',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body className="bg-white text-gray-900 antialiased">{children}</body>
    </html>
  )
}
