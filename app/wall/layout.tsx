import BrandShell from '@/lib/wall/BrandShell'

export default function Layout({ children }: { children: React.ReactNode }) {
  return <BrandShell>{children}</BrandShell>
}
