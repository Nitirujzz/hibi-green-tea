import CustomerCard from './CustomerCard'
import { demoMode } from '@/lib/yaan/auth'

export const dynamic = 'force-dynamic' // reads settings when opened, not when built

export default function Page() {
  return <CustomerCard liffId={process.env.YAAN_LIFF_ID || ''} demo={demoMode} />
}
