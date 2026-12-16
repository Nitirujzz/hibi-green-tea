import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { brand, brandCssVars } from '@/lib/wall/brand'
import DrawPage from '@/../app/draw/page'
import WallPage from '@/../app/wall/page'
import { installMockApi, seed } from './mock'

installMockApi()

// A few sample drawings so the wall is not empty when the demo opens
const SAMPLES: [number, number, string | null, string][] = [
  [0, 0, 'มิว', 'เมอร์รี่คริสต์มาสนะ'],
  [1, 3, 'ต้น', 'ขอให้ปีหน้าผิวปังใจฟู'],
  [2, 1, null, 'สุขสันต์วันคริสต์มาส'],
  [6, 2, 'แพร', 'ขอบคุณคุณหมอทุกคน'],
  [7, 4, 'บีม', 'ปีใหม่ขอให้สุขภาพแข็งแรง'],
  [4, 5, null, 'รักทุกคนที่คลินิก'],
]
function sampleImage(shapeIndex: number, colorIndex: number) {
  const s = brand.shapes[shapeIndex % brand.shapes.length]
  const c = brand.colors[colorIndex % brand.colors.length]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 116 116" width="360" height="360">` +
    `<defs><clipPath id="c"><path d="${s.path}"/></clipPath></defs>` +
    `<path d="${s.path}" fill="${c.hex}" stroke="#3f291b" stroke-width="1.5"/>` +
    `<g clip-path="url(#c)" fill="none" stroke="${c.id === 'cocoa' ? '#fff294' : '#ff7dbe'}" stroke-width="3" stroke-linecap="round">` +
    `<path d="M10 62 Q25 48 40 62 T70 62 T100 62"/></g>` +
    `<g fill="#fff294"><circle cx="34" cy="40" r="3"/><circle cx="64" cy="36" r="2.4"/><circle cx="52" cy="78" r="2.6"/></g></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
// ?seed=200 fills the wall with that many drawings, to see a full event (half of them lambs, which walk)
const extra = Math.min(500, Number(new URLSearchParams(location.search).get('seed')) || 0)
const samples: [number, number, string | null, string][] = [
  ...SAMPLES,
  ...Array.from({ length: extra }, (_, i): [number, number, string | null, string] => [i % 2 ? i % brand.shapes.length : 0, i % brand.colors.length, `แขก ${i + 1}`, SAMPLES[i % SAMPLES.length][3]]),
]
seed(samples.map(([si, ci, name, message]) => ({ shape: brand.shapes[si % brand.shapes.length].id, color: brand.colors[ci % brand.colors.length].id, name, message, imageUrl: sampleImage(si, ci) })))

type View = 'both' | 'wall' | 'phone'

function Demo() {
  const [wide, setWide] = useState(() => window.innerWidth >= 980)
  const [view, setView] = useState<View>(() => {
    const h = location.hash.slice(1)
    return h === 'wall' || h === 'phone' ? h : window.innerWidth >= 980 ? 'both' : 'phone'
  })
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 980)
    const onHash = () => {
      const h = location.hash.slice(1)
      if (h === 'wall' || h === 'phone') setView(h)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('hashchange', onHash)
    }
  }, [])
  const shown = view === 'both' && !wide ? 'phone' : view
  const pick = (v: View) => {
    setView(v)
    try {
      history.replaceState(null, '', v === 'both' ? location.pathname : `#${v}`)
    } catch {
      // the frame may not allow it
    }
  }
  const tabs: [View, string][] = wide
    ? [['both', 'จอ + มือถือ'], ['wall', 'จอใหญ่'], ['phone', 'มือถือ']]
    : [['phone', 'มือถือ'], ['wall', 'จอใหญ่']]

  return (
    <div className="demo">
      <style dangerouslySetInnerHTML={{ __html: brandCssVars(brand) }} />
      <header className="bar">
        <span className="brand">{brand.shortName} Wish Wall <em>ทดลอง</em></span>
        <nav>
          {tabs.map(([v, label]) => (
            <button key={v} className={shown === v ? 'on' : ''} onClick={() => pick(v)}>
              {label}
            </button>
          ))}
        </nav>
        <span className="note">ข้อมูลอยู่ในหน้านี้เท่านั้น รีเฟรชแล้วหาย · เซลฟี่ใช้ “เลือกจากอัลบั้ม”</span>
      </header>
      <div className={`stage ${shown}`}>
        <section className="wallbox" hidden={shown === 'phone'}>
          <WallPage />
        </section>
        <section className="phonebox" hidden={shown === 'wall'}>
          <div className="phone">
            <DrawPage />
          </div>
        </section>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
