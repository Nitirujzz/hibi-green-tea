'use client'

// Photo booth on the guest's phone: front camera inside the Christmas frame, 3-2-1 countdown,
// several shots in a row, then the framed photo and an animated GIF to save. The chosen shot
// (with the face found from the guide circle) then goes on to become the selfie mascot.
import { useEffect, useRef, useState } from 'react'
import { brand } from '@/lib/wall/brand'
import {
  BOOTH_GUIDE,
  canvasBlob,
  captureShot,
  composeFramed,
  faceSquare,
  makeGif,
  saveFile,
} from '@/lib/wall/booth'

type Props = {
  card: string
  onBack: () => void
  onFace: (shot: HTMLCanvasElement, face: { cx: number; cy: number; side: number }) => void
}

const STILL_WIDTH = 1080
const GIF_WIDTH = 540
const GIF_DELAY_MS = 650

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Wait until the video shows real frames (at most 4 s)
function videoReady(v: HTMLVideoElement): Promise<boolean> {
  if (v.videoWidth) return Promise.resolve(true)
  return new Promise((done) => {
    const ok = () => {
      if (!v.videoWidth) return
      clean()
      done(true)
    }
    const t = setTimeout(() => {
      clean()
      done(!!v.videoWidth)
    }, 4000)
    const clean = () => {
      clearTimeout(t)
      v.removeEventListener('loadedmetadata', ok)
      v.removeEventListener('playing', ok)
      v.removeEventListener('resize', ok)
    }
    v.addEventListener('loadedmetadata', ok)
    v.addEventListener('playing', ok)
    v.addEventListener('resize', ok)
  })
}

export default function Booth({ card, onBack, onFace }: Props) {
  const booth = brand.booth!
  const win = booth.window
  const [phase, setPhase] = useState<'camera' | 'shooting' | 'result'>('camera')
  const [camState, setCamState] = useState<'starting' | 'ready' | 'failed'>('starting')
  const [count, setCount] = useState<number | null>(null)
  const [shotNo, setShotNo] = useState(0)
  const [flash, setFlash] = useState(false)
  const [shots, setShots] = useState<HTMLCanvasElement[]>([])
  const [chosen, setChosen] = useState(0)
  const [view, setView] = useState<'gif' | 'still'>('gif')
  const [still, setStill] = useState<{ url: string; blob: Blob } | null>(null)
  const [gif, setGif] = useState<{ url: string; blob: Blob } | null>(null)
  const [making, setMaking] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const art = useRef<{ frame: HTMLImageElement; logo: HTMLImageElement | null } | null>(null)
  const cancelled = useRef(false)

  // frame art and logo, loaded once
  useEffect(() => {
    let alive = true
    cancelled.current = false
    Promise.all([loadImg(booth.frame), brand.logo ? loadImg(brand.logo.src).catch(() => null) : Promise.resolve(null)]).then(
      ([frame, logo]) => alive && (art.current = { frame, logo })
    )
    return () => {
      alive = false
      cancelled.current = true
    }
  }, [booth.frame])

  // front camera while on the camera screens
  useEffect(() => {
    if (phase === 'result') return
    let stream: MediaStream | null = null
    let stop = false
    setCamState('starting')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('failed')
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then(async (s) => {
        if (stop) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const v = videoRef.current
        if (!v) return
        v.srcObject = s
        await v.play().catch(() => undefined)
        // ready only once frames arrive (some phones need a moment, or a tap, to start the video)
        if (!(await videoReady(v)) && !stop) return setCamState('failed')
        if (!stop) setCamState('ready')
      })
      .catch(() => !stop && setCamState('failed'))
    return () => {
      stop = true
      stream?.getTracks().forEach((t) => t.stop())
    }
    // the camera stays on across camera → shooting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'result'])

  // framed photo and GIF whenever the shots or the chosen one change
  useEffect(() => {
    if (phase !== 'result' || !shots.length) return
    let alive = true
    ;(async () => {
      for (let i = 0; i < 50 && !art.current; i++) await sleep(100)
      const a = art.current
      if (!a) return setNote('โหลดเฟรมไม่สำเร็จ ลองใหม่อีกครั้งนะ')
      setMaking(true)
      const s = composeFramed(a.frame, a.logo, shots[chosen], STILL_WIDTH)
      const sb = await canvasBlob(s, 'image/jpeg', 0.9)
      if (!alive) return
      setStill((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { url: URL.createObjectURL(sb), blob: sb }
      })
      if (shots.length > 1 && !gif) {
        await sleep(30) // let the still show first
        const frames = shots.map((shot) => composeFramed(a.frame, a.logo, shot, GIF_WIDTH))
        const gb = makeGif(frames, GIF_DELAY_MS)
        if (!alive) return
        setGif({ url: URL.createObjectURL(gb), blob: gb })
      }
      setMaking(false)
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, shots, chosen])

  useEffect(
    () => () => {
      if (still) URL.revokeObjectURL(still.url)
      if (gif) URL.revokeObjectURL(gif.url)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  async function shoot() {
    const v = videoRef.current
    if (!v) return
    if (!v.videoWidth) {
      await v.play().catch(() => undefined)
      if (!(await videoReady(v))) {
        setCamState('failed')
        setNote('กล้องยังไม่พร้อม ลองกด “ถ่ายด้วยกล้องมือถือ” แทนนะ')
        return
      }
    }
    setPhase('shooting')
    const taken: HTMLCanvasElement[] = []
    for (let i = 0; i < booth.shots; i++) {
      setShotNo(i + 1)
      for (let n = i === 0 ? 3 : 2; n > 0; n--) {
        setCount(n)
        await sleep(800)
        if (cancelled.current) return
      }
      setCount(null)
      taken.push(captureShot(v, v.videoWidth, v.videoHeight, true)) // mirrored, like the preview
      setFlash(true)
      await sleep(160)
      setFlash(false)
    }
    resetResults()
    setShots(taken)
    setChosen(0)
    setView('gif')
    setPhase('result')
  }

  function resetResults() {
    if (still) URL.revokeObjectURL(still.url)
    if (gif) URL.revokeObjectURL(gif.url)
    setStill(null)
    setGif(null)
    setNote(null)
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const url = URL.createObjectURL(file)
    try {
      const img = await loadImg(url)
      resetResults()
      setShots([captureShot(img, img.naturalWidth, img.naturalHeight, false)])
      setChosen(0)
      setView('still')
      setPhase('result')
    } catch {
      setNote('เปิดรูปนี้ไม่ได้ ลองรูปอื่นนะ')
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  async function save(kind: 'still' | 'gif') {
    const f = kind === 'still' ? still : gif
    if (!f) return
    const ok = await saveFile(f.blob, `${booth.fileName}.${kind === 'still' ? 'jpg' : 'gif'}`)
    setNote(ok ? null : 'บันทึกไม่ได้ในแอปนี้ กดค้างที่รูปแล้วเลือก “บันทึกรูป” แทนได้เลย')
  }

  const frameBox = (children: React.ReactNode) => (
    <div className="relative mx-auto w-full max-w-[44dvh] overflow-hidden rounded-[18px] shadow-lg" style={{ aspectRatio: `${booth.size[0]} / ${booth.size[1]}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={booth.frame} alt="" className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  )
  const windowStyle = { left: `${win.x * 100}%`, top: `${win.y * 100}%`, width: `${win.w * 100}%`, height: `${win.h * 100}%` }

  // ---------- result ----------
  if (phase === 'result') {
    const showing = view === 'gif' && gif ? gif : still
    return (
      <section className="flex flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              resetResults()
              setShots([])
              setPhase('camera')
            }}
            className="rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm"
          >
            ‹ ถ่ายใหม่
          </button>
          <span className="rounded-full bg-w-primary px-3 py-1.5 text-sm font-medium text-w-on-primary">รูปของคุณ 🎄</span>
        </div>

        <div className={`${card} flex flex-col gap-3 p-3`}>
          <div className="relative mx-auto w-full max-w-[44dvh]" style={{ aspectRatio: `${booth.size[0]} / ${booth.size[1]}` }}>
            {showing ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={showing.url} alt="รูปพร้อมเฟรมคริสต์มาส" className="h-full w-full rounded-[18px] shadow-lg" />
            ) : (
              <div className="flex h-full items-center justify-center rounded-[18px] bg-w-chip text-sm text-w-ink/60">กำลังใส่เฟรม…</div>
            )}
          </div>

          {shots.length > 1 && (
            <div className="grid grid-cols-2 gap-1 rounded-full bg-w-chip p-1 text-sm font-medium">
              {(['gif', 'still'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setView(k)}
                  className={`rounded-full py-1.5 ${view === k ? 'bg-w-primary text-w-on-primary' : 'text-w-ink/70'}`}
                >
                  {k === 'gif' ? `🎞 GIF ${gif ? '' : '(กำลังทำ…)'}` : '🖼 รูปนิ่ง'}
                </button>
              ))}
            </div>
          )}

          {shots.length > 1 && (
            <div>
              <p className="mb-1.5 text-center text-xs text-w-ink/60">เลือกรูปที่ชอบที่สุด ใช้เป็นรูปนิ่งและหน้าลูกแกะ</p>
              <div className="grid grid-cols-4 gap-2">
                {shots.map((s, i) => (
                  <button
                    key={i}
                    aria-label={`รูปที่ ${i + 1}`}
                    onClick={() => {
                      setChosen(i)
                      setView('still')
                    }}
                    className={`aspect-square overflow-hidden rounded-xl ring-offset-2 ring-offset-w-card ${
                      i === chosen ? 'ring-[3px] ring-w-primary' : 'ring-1 ring-black/10'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.toDataURL('image/jpeg', 0.6)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={`grid gap-2 ${shots.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <button
              onClick={() => save('still')}
              disabled={!still || making}
              className="rounded-full border border-w-border bg-white/80 py-3 text-sm font-bold text-w-primary disabled:opacity-50"
            >
              💾 บันทึกรูป
            </button>
            {shots.length > 1 && (
              <button
                onClick={() => save('gif')}
                disabled={!gif}
                className="rounded-full border border-w-border bg-white/80 py-3 text-sm font-bold text-w-primary disabled:opacity-50"
              >
                🎞 บันทึก GIF
              </button>
            )}
          </div>
          <p className="text-center text-[11px] leading-relaxed text-w-ink/55">ถ้ากดบันทึกไม่ได้ กดค้างที่รูปด้านบนแล้วเลือก “บันทึกรูป”</p>
          {note && <p className="rounded-2xl bg-w-accent/10 px-3 py-2 text-center text-sm font-medium text-w-error">{note}</p>}
        </div>

        <button
          onClick={() => onFace(shots[chosen], faceSquare(shots[chosen]))}
          className="relative w-full rounded-full bg-gradient-to-b from-w-btn-from to-w-btn-to py-4 text-lg font-bold text-w-on-primary shadow-[0_10px_24px_-8px_rgb(var(--w-btn-from)/.8)] active:scale-[.98]"
        >
          🐑 ต่อไป: ใส่หน้าในลูกแกะ ขึ้นจอ
        </button>
      </section>
    )
  }

  // ---------- camera and shooting ----------
  const shooting = phase === 'shooting'
  return (
    <section className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          disabled={shooting}
          className="rounded-full bg-w-card/80 px-3 py-1.5 text-sm font-medium text-w-primary shadow-sm disabled:opacity-40"
        >
          ‹ กลับ
        </button>
        <span className="rounded-full bg-w-primary px-3 py-1.5 text-sm font-medium text-w-on-primary">
          {shooting ? `รูปที่ ${shotNo}/${booth.shots}` : `ถ่าย ${booth.shots} รูปกับเฟรมคริสต์มาส`}
        </span>
      </div>

      <div className={`${card} p-3`}>
        {frameBox(
          <>
            <div className="absolute overflow-hidden rounded-[2.5%] bg-w-canvas" style={windowStyle}>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full -scale-x-100 object-cover ${camState === 'ready' ? '' : 'opacity-0'}`}
              />
              {camState !== 'ready' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-w-on-primary/90">
                  <span className="text-4xl">{camState === 'starting' ? '📷' : '🙈'}</span>
                  {camState === 'starting'
                    ? 'กำลังเปิดกล้อง… กด “อนุญาต” ถ้ามีถามนะ'
                    : 'เปิดกล้องในหน้านี้ไม่ได้ กด “ถ่ายด้วยกล้องมือถือ” ด้านล่างแทนได้เลย (ถ้าเปิดจาก LINE ลองกด ⋯ แล้วเปิดใน Safari หรือ Chrome ก็ได้)'}
                </div>
              )}
              {camState === 'ready' && (
                <div
                  className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-dashed border-white/80 shadow-[0_0_0_200vmax_rgba(0,0,0,.12)]"
                  style={{ left: `${BOOTH_GUIDE.cx * 100}%`, top: `${BOOTH_GUIDE.cy * 100}%`, width: `${BOOTH_GUIDE.r * 200}%` }}
                />
              )}
              {count !== null && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <style>{'@keyframes boothPop{from{transform:scale(1.7);opacity:0}to{transform:scale(1);opacity:1}}'}</style>
                  <span
                    key={`${shotNo}-${count}`}
                    className="text-[22vmin] font-bold text-white drop-shadow-[0_4px_12px_rgba(0,0,0,.5)]"
                    style={{ animation: 'boothPop .35s ease-out' }}
                  >
                    {count}
                  </span>
                </div>
              )}
              {flash && <div className="absolute inset-0 bg-white" />}
            </div>
          </>
        )}
        <p className="mt-2.5 text-center text-xs text-w-ink/65">
          {shooting
            ? 'ยิ้ม! เปลี่ยนท่าได้ทุกรูปนะ 😄'
            : camState === 'failed'
              ? 'ถ่าย 1 รูปด้วยกล้องมือถือ แล้วระบบใส่กรอบคริสต์มาสให้'
              : 'ให้หน้าอยู่ในวงกลม แล้วกดเริ่ม จะนับ 3-2-1 แล้วถ่ายต่อกัน 4 รูป'}
        </p>

        {camState === 'ready' && !shooting && (
          <button
            onClick={shoot}
            className="mt-3 w-full rounded-full bg-gradient-to-b from-w-btn-from to-w-btn-to py-4 text-lg font-bold text-w-on-primary shadow-[0_10px_24px_-8px_rgb(var(--w-btn-from)/.8)] active:scale-[.98]"
          >
            📸 เริ่มถ่าย {booth.shots} รูป
          </button>
        )}
        {!shooting && camState === 'failed' && (
          // the phone's own camera app: works where the page may not use the camera (LINE, IG, previews)
          <label className="mt-3 block w-full cursor-pointer rounded-full bg-gradient-to-b from-w-btn-from to-w-btn-to py-4 text-center text-lg font-bold text-w-on-primary shadow-[0_10px_24px_-8px_rgb(var(--w-btn-from)/.8)] active:scale-[.98]">
            📷 ถ่ายด้วยกล้องมือถือ
            <input type="file" accept="image/*" capture="user" className="hidden" onChange={pick} />
          </label>
        )}
        {!shooting && (
          <div className="mt-2 flex gap-2">
            {camState !== 'failed' && (
              <label className="flex-1 cursor-pointer rounded-full border border-w-border bg-white/70 py-2.5 text-center text-sm font-medium">
                📷 กล้องมือถือ
                <input type="file" accept="image/*" capture="user" className="hidden" onChange={pick} />
              </label>
            )}
            <label className="flex-1 cursor-pointer rounded-full border border-w-border bg-white/70 py-2.5 text-center text-sm font-medium">
              🖼 เลือกจากอัลบั้ม
              <input type="file" accept="image/*" className="hidden" onChange={pick} />
            </label>
          </div>
        )}
      </div>
      {note && <p className="rounded-2xl bg-w-accent/10 px-3 py-2 text-center text-sm font-medium text-w-error">{note}</p>}
      <p className="px-2 text-center text-xs leading-relaxed text-w-ink/60">
        รูปอยู่ในมือถือของคุณเท่านั้น จะยังไม่ถูกส่งไปไหนจนกว่าคุณจะกด “ยินยอม” และ “ส่งขึ้นจอ” ในขั้นต่อไป
      </p>
    </section>
  )
}
