import { displayFont, thaiFont } from '@/lib/wall/fonts'

export default function WallLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${displayFont.variable} ${thaiFont.variable} font-[family-name:var(--font-wall-thai)]`}>{children}</div>
}
