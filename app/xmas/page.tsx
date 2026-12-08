'use client'
// Hibi & Capy Christmas Piano — a falling-notes rhythm mini game (original game; public-domain carols).
// Tap the key when a note reaches the gold line. "โหมดโชว์" plays itself (for screen-recording Shorts).
import { useCallback, useEffect, useRef, useState } from 'react'
import { SONGS, SOLFEGE, FREQ, KEYS, type Song } from './songs'

type Screen = 'menu' | 'play' | 'result'
type Judge = 'perfect' | 'good' | 'miss'
type N = { lane: number; t: number; dur: number; judged: Judge | null }
type Result = { score: number; perfect: number; good: number; miss: number; maxCombo: number; total: number; song: Song; auto: boolean }

const LANES = KEYS.length
const FALL = 2.2          // seconds a note takes to fall from the top to the hit line
const PERFECT = 0.09, GOOD = 0.17
const KEYMAP = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l']
const BEST_KEY = 'hibi_xmas_best'

// ---------- audio (Web Audio synth: soft piano + bell + sleigh bells) ----------
class Synth {
  ctx: AudioContext
  out: GainNode
  noise: AudioBuffer
  constructor() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC()
    this.out = this.ctx.createGain(); this.out.gain.value = 0.9
    const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp).connect(this.ctx.destination)
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate)
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  note(freq: number, at = this.ctx.currentTime, len = 0.9, vol = 0.32) {
    const g = this.ctx.createGain(); g.connect(this.out)
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + len + 0.6)
    ;([[1, 'triangle', 1], [2, 'sine', 0.35], [4, 'sine', 0.08]] as const).forEach(([m, type, v]) => {
      const o = this.ctx.createOscillator(), og = this.ctx.createGain(); o.type = type; o.frequency.value = freq * m; og.gain.value = v
      o.connect(og).connect(g); o.start(at); o.stop(at + len + 0.7)
    })
  }
  bells(at: number, vol = 0.05) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain()
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 7000
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12)
    s.connect(f).connect(g).connect(this.out); s.start(at); s.stop(at + 0.15)
  }
}

function buildNotes(song: Song, start: number): N[] {
  const spb = 60 / song.bpm; let t = start; const out: N[] = []
  for (const [lane, beats] of song.notes) { if (lane >= 0) out.push({ lane, t, dur: beats * spb, judged: null }); t += beats * spb }
  return out
}

function rank(acc: number) {
  if (acc >= 0.9) return { stars: 3, title: 'Matcha Maestro 🎄', img: '/game/both_cheer.webp', line: 'Hibi & Capy ยืนปรบมือให้เลย!' }
  if (acc >= 0.7) return { stars: 2, title: 'Hibi ชมเลย! 🐰', img: '/game/hibi_win.webp', line: 'อีกนิดเดียวก็เป็น Maestro แล้ว' }
  if (acc >= 0.4) return { stars: 1, title: 'Capy ปรบมือให้ 🍊', img: '/game/capy_win.webp', line: 'จังหวะเริ่มเข้ามือแล้ว ลองอีกรอบ!' }
  return { stars: 0, title: 'Capy ยังซ้อมอยู่ 🦫', img: '/game/capy_lose.webp', line: 'ไม่เป็นไร ลองโหมดโชว์ดูก่อนก็ได้นะ' }
}

export default function XmasPiano() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [song, setSong] = useState<Song>(SONGS[0])
  const [auto, setAuto] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [best, setBest] = useState<Record<string, number>>({})

  useEffect(() => { try { setBest(JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}')) } catch { /* private mode */ } }, [])

  const finish = useCallback((r: Result) => {
    setResult(r)
    if (!r.auto && r.score > (best[r.song.id] ?? 0)) {
      const nb = { ...best, [r.song.id]: r.score }; setBest(nb)
      try { localStorage.setItem(BEST_KEY, JSON.stringify(nb)) } catch { /* ignore */ }
    }
    setScreen('result')
  }, [best])

  return (
    <main className="xm-wrap">
      {screen === 'menu' && <Menu song={song} setSong={setSong} auto={auto} setAuto={setAuto} best={best} onStart={() => setScreen('play')} />}
      {screen === 'play' && <Play song={song} auto={auto} onEnd={finish} onQuit={() => setScreen('menu')} />}
      {screen === 'result' && result && <ResultView r={result} best={best[result.song.id] ?? 0} onAgain={() => setScreen('play')} onMenu={() => setScreen('menu')} />}
    </main>
  )
}

function Menu({ song, setSong, auto, setAuto, best, onStart }: { song: Song; setSong: (s: Song) => void; auto: boolean; setAuto: (b: boolean) => void; best: Record<string, number>; onStart: () => void }) {
  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="text-center">
        <div style={{ fontSize: 13, letterSpacing: 4, opacity: .8, fontFamily: 'Prompt', fontWeight: 600 }}>HIBI MATCHA CAFE</div>
        <h1 className="xm-title" style={{ fontSize: 34, marginTop: 6 }}>🎄 Christmas Piano<br /><span style={{ color: '#ffd23f' }}>with Hibi &amp; Capy</span></h1>
        <img src="/game/both_cheer.webp" alt="Hibi & Capy" width={220} height={220} style={{ width: 220, height: 220, objectFit: 'contain', margin: '6px auto 0', filter: 'drop-shadow(0 12px 18px rgba(0,0,0,.35))' }} />
        <p style={{ fontSize: 16, opacity: .9 }}>กดคีย์ตอนโน้ตตกถึง <b style={{ color: '#ffd23f' }}>เส้นสีทอง</b> ให้ตรงจังหวะ 🎹</p>
      </div>
      <div className="xm-card p-4 flex flex-col gap-2">
        <div className="xm-title" style={{ fontSize: 18 }}>เลือกเพลง</div>
        {SONGS.map(s => (
          <button key={s.id} className={`xm-song ${s.id === song.id ? 'on' : ''}`} onClick={() => setSong(s)}>
            <span style={{ fontSize: 26 }}>{s.id === 'jingle' ? '🔔' : s.id === 'wish' ? '🎁' : '🌲'}</span>
            <span style={{ flex: 1 }}><b style={{ fontFamily: 'Prompt' }}>{s.title}</b><br /><span style={{ fontSize: 14, color: '#6b6a55' }}>{s.th}{best[s.id] ? ` · สถิติ ${best[s.id].toLocaleString()}` : ''}</span></span>
            <span className="xm-lv">{s.level}</span>
          </button>
        ))}
        <label className="flex items-center gap-3 mt-2" style={{ fontSize: 15 }}>
          <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} style={{ width: 22, height: 22, accentColor: '#e5484d' }} />
          <span><b>โหมดโชว์</b> — เล่นอัตโนมัติ ดูโน้ตก่อน / อัดคลิปลงโซเชียล</span>
        </label>
      </div>
      <button className="xm-btn xm-red" onClick={onStart}>{auto ? '▶︎ ดูโหมดโชว์' : '🎹 เริ่มเล่น!'}</button>
      <p className="text-center" style={{ fontSize: 13, opacity: .7 }}>เพลงคริสต์มาสพื้นบ้าน (Public Domain) · เปิดเสียงด้วยนะ 🔊</p>
    </div>
  )
}

function Play({ song, auto, onEnd, onQuit }: { song: Song; auto: boolean; onEnd: (r: Result) => void; onQuit: () => void }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null)
  const scoreEl = useRef<HTMLSpanElement>(null), comboEl = useRef<HTMLSpanElement>(null), judgeEl = useRef<HTMLDivElement>(null)
  const hibiEl = useRef<HTMLImageElement>(null), capyEl = useRef<HTMLImageElement>(null)
  const st = useRef({ synth: null as Synth | null, notes: [] as N[], start: 0, end: 0, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, flash: Array(LANES).fill(0), done: false })
  const snow = useRef(Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.4, v: 0.02 + Math.random() * 0.05 })))

  const react = useCallback((j: Judge) => {
    const s = st.current
    if (judgeEl.current) {
      judgeEl.current.textContent = j === 'perfect' ? 'PERFECT ✨' : j === 'good' ? 'GOOD 👍' : 'MISS 💦'
      judgeEl.current.style.color = j === 'perfect' ? '#ffd23f' : j === 'good' ? '#a8d48a' : '#ff9aa0'
      judgeEl.current.classList.remove('xm-pop'); void judgeEl.current.offsetWidth; judgeEl.current.classList.add('xm-pop')
    }
    if (scoreEl.current) scoreEl.current.textContent = s.score.toLocaleString()
    if (comboEl.current) comboEl.current.textContent = s.combo > 1 ? `${s.combo} combo` : ''
    const el = j === 'miss' ? capyEl.current : hibiEl.current
    if (el) {
      if (j === 'miss' && capyEl.current) { capyEl.current.src = '/game/capy_lose.webp'; setTimeout(() => { if (capyEl.current) capyEl.current.src = '/game/capy_ready.webp' }, 650) }
      if (j === 'perfect' && hibiEl.current) { hibiEl.current.src = '/game/hibi_win.webp'; setTimeout(() => { if (hibiEl.current) hibiEl.current.src = '/game/hibi_ready.webp' }, 500) }
      const cls = j === 'miss' ? 'xm-shake' : 'xm-pop'; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls)
    }
  }, [])

  const judge = useCallback((n: N, j: Judge) => {
    const s = st.current; n.judged = j
    if (j === 'miss') { s.miss++; s.combo = 0 }
    else {
      s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo)
      if (j === 'perfect') s.perfect++; else s.good++
      s.score += (j === 'perfect' ? 100 : 60) + Math.min(s.combo, 30) * 5
    }
    react(j)
  }, [react])

  const press = useCallback((lane: number) => {
    const s = st.current; if (!s.synth || s.done) return
    const now = s.synth.ctx.currentTime
    s.flash[lane] = now
    s.synth.note(FREQ[lane], now, 0.6)
    let best: N | null = null
    for (const n of s.notes) { if (n.judged || n.lane !== lane) continue; if (Math.abs(now - n.t) <= GOOD && (!best || Math.abs(now - n.t) < Math.abs(now - best.t))) best = n }
    if (best) judge(best, Math.abs(now - best.t) <= PERFECT ? 'perfect' : 'good')
  }, [judge])

  useEffect(() => {
    const s = st.current, synth = new Synth(); s.synth = synth
    void synth.ctx.resume()
    s.start = synth.ctx.currentTime + 3.2
    s.notes = buildNotes(song, s.start)
    const last = s.notes[s.notes.length - 1]; s.end = last.t + last.dur + 1.2
    const spb = 60 / song.bpm
    for (let t = s.start; t < s.end - 1; t += spb) synth.bells(t, Math.round((t - s.start) / spb) % 2 ? 0.03 : 0.06)
    if (auto) s.notes.forEach(n => synth.note(FREQ[n.lane], n.t, Math.min(n.dur, 1.2)))

    const canvas = cv.current!, g = canvas.getContext('2d')!
    let raf = 0, W = 0, H = 0
    const fit = () => { const r = box.current!.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; g.setTransform(dpr, 0, 0, dpr, 0, 0) }
    fit(); window.addEventListener('resize', fit)

    const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
    const draw = () => {
      const now = synth.ctx.currentTime, keyH = Math.min(150, H * 0.22), hitY = H - keyH, lw = W / LANES, speed = hitY / FALL
      // auto-judging + misses
      for (const n of s.notes) {
        if (n.judged) continue
        if (auto && now >= n.t) { s.flash[n.lane] = now; judge(n, 'perfect') }
        else if (now - n.t > GOOD) judge(n, 'miss')
      }
      g.clearRect(0, 0, W, H)
      // lanes + snow
      for (let i = 0; i < LANES; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(255,255,255,.05)'; g.fillRect(i * lw, 0, lw, hitY) }
      g.fillStyle = 'rgba(255,255,255,.75)'
      for (const f of snow.current) { f.y = (f.y + f.v / 60) % 1; g.beginPath(); g.arc(f.x * W, f.y * hitY, f.r, 0, 7); g.fill() }
      // notes
      for (const n of s.notes) {
        if (n.judged && n.judged !== 'miss') continue
        const yb = hitY - (n.t - now) * speed, len = Math.max(26, n.dur * speed - 8), yt = yb - len
        if (yb < -10 || yt > hitY + 40) continue
        const x = n.lane * lw + 4, w = lw - 8, red = n.lane % 2 === 0
        g.globalAlpha = n.judged === 'miss' ? 0.25 : 1
        const grd = g.createLinearGradient(0, yt, 0, yb); grd.addColorStop(0, red ? '#ff8a8f' : '#b9e68f'); grd.addColorStop(1, red ? '#e5484d' : '#5f9e3a')
        g.fillStyle = grd; rr(x, yt, w, len, 10); g.fill()
        g.fillStyle = 'rgba(255,255,255,.9)'; g.font = `600 ${Math.min(14, lw * 0.32)}px Prompt, sans-serif`; g.textAlign = 'center'
        g.fillText(SOLFEGE[n.lane], x + w / 2, yb - 8); g.globalAlpha = 1
      }
      // hit line
      g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.setLineDash([10, 6]); g.beginPath(); g.moveTo(0, hitY); g.lineTo(W, hitY); g.stroke(); g.setLineDash([])
      // keyboard (white keys + decorative black keys)
      for (let i = 0; i < LANES; i++) {
        const lit = now - s.flash[i] < 0.16, x = i * lw
        g.fillStyle = lit ? (i % 2 === 0 ? '#ffd0d2' : '#dff2cc') : '#fffaf0'; rr(x + 1.5, hitY + 3, lw - 3, keyH - 6, 8); g.fill()
        g.fillStyle = '#243e1b'; g.textAlign = 'center'; g.font = `700 ${Math.min(15, lw * 0.34)}px Prompt, sans-serif`
        g.fillText(SOLFEGE[i], x + lw / 2, H - 30); g.font = `600 ${Math.min(12, lw * 0.26)}px Prompt, sans-serif`; g.fillStyle = '#7b7a64'; g.fillText(KEYS[i].replace(/\d/, ''), x + lw / 2, H - 13)
      }
      g.fillStyle = '#243e1b'
      ;[0, 1, 3, 4, 6, 7].forEach(i => { const x = (i + 1) * lw - lw * 0.2; rr(x, hitY + 3, lw * 0.4, keyH * 0.48, 5); g.fill() })
      // countdown
      if (now < s.start - 0.2) {
        const c = Math.ceil(s.start - 0.2 - now); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, W, hitY)
        g.fillStyle = '#ffd23f'; g.font = '700 84px Prompt, sans-serif'; g.textAlign = 'center'; g.fillText(c > 3 ? '3' : String(c), W / 2, hitY / 2)
      }
      if (now > s.end && !s.done) {
        s.done = true
        onEnd({ score: s.score, perfect: s.perfect, good: s.good, miss: s.miss, maxCombo: s.maxCombo, total: s.notes.length, song, auto })
        return
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    const onKey = (e: KeyboardEvent) => { const i = KEYMAP.indexOf(e.key.toLowerCase()); if (i >= 0 && !e.repeat && !auto) press(i) }
    window.addEventListener('keydown', onKey)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); window.removeEventListener('keydown', onKey); void synth.ctx.close() }
  }, [song, auto, judge, press, onEnd])

  const onPointer = (e: React.PointerEvent) => {
    if (auto) return
    const r = cv.current!.getBoundingClientRect(); press(Math.max(0, Math.min(LANES - 1, Math.floor(((e.clientX - r.left) / r.width) * LANES))))
  }

  return (
    <div className="flex flex-col" style={{ height: 'calc(100dvh - 32px)' }}>
      <div className="xm-hud" style={{ gap: 8 }}>
        <img ref={hibiEl} src="/game/hibi_ready.webp" alt="Hibi" width={64} height={64} style={{ width: 64, height: 64, objectFit: 'contain' }} />
        <div className="text-center" style={{ flex: 1 }}>
          <div style={{ fontSize: 13, opacity: .8 }}>{song.title}{auto ? ' · โหมดโชว์' : ''}</div>
          <span ref={scoreEl} style={{ fontSize: 30, color: '#ffd23f' }}>0</span>
          <div><span ref={comboEl} style={{ fontSize: 14, opacity: .9 }} /></div>
        </div>
        <img ref={capyEl} src="/game/capy_ready.webp" alt="Capy" width={64} height={64} style={{ width: 64, height: 64, objectFit: 'contain' }} />
      </div>
      <div ref={box} onPointerDown={onPointer} style={{ position: 'relative', flex: 1, marginTop: 8, borderRadius: 20, overflow: 'hidden', background: 'rgba(0,0,0,.18)', touchAction: 'none' }}>
        <canvas ref={cv} />
        <div ref={judgeEl} className="xm-judge" />
      </div>
      <button className="xm-btn xm-ghost" style={{ marginTop: 10, padding: '8px 16px', fontSize: 15 }} onClick={onQuit}>✕ ออก</button>
    </div>
  )
}

function ResultView({ r, best, onAgain, onMenu }: { r: Result; best: number; onAgain: () => void; onMenu: () => void }) {
  const acc = r.total ? (r.perfect + r.good * 0.6) / r.total : 0, k = rank(acc)
  const share = async () => {
    const text = `ได้ ${r.score.toLocaleString()} แต้ม (${'⭐'.repeat(k.stars) || '—'}) เพลง ${r.song.title} ในเกม Christmas Piano ของ Hibi & Capy 🎄🎹 ลองแข่งกันมั้ย? @hibimatchacafe`
    try { if (navigator.share) await navigator.share({ text, url: location.href }); else { await navigator.clipboard.writeText(`${text} ${location.href}`); alert('คัดลอกข้อความแล้ว 📋') } } catch { /* cancelled */ }
  }
  return (
    <div className="flex flex-col gap-4 py-3 text-center">
      <div className="xm-title" style={{ fontSize: 16, opacity: .85 }}>{r.song.title}{r.auto ? ' · โหมดโชว์' : ''}</div>
      <img src={k.img} alt="" width={210} height={210} style={{ width: 210, height: 210, objectFit: 'contain', margin: '0 auto', filter: 'drop-shadow(0 12px 18px rgba(0,0,0,.35))' }} />
      <div className="xm-title" style={{ fontSize: 30, color: '#ffd23f' }}>{k.title}</div>
      <div style={{ fontSize: 34, letterSpacing: 6 }}>{'⭐'.repeat(k.stars)}{'☆'.repeat(3 - k.stars)}</div>
      <div className="xm-card p-4" style={{ fontSize: 16 }}>
        <div className="xm-title" style={{ fontSize: 40 }}>{r.score.toLocaleString()}</div>
        <div style={{ color: '#6b6a55' }}>{k.line}</div>
        <div className="flex justify-around mt-3" style={{ fontFamily: 'Prompt', fontWeight: 600 }}>
          <span style={{ color: '#b8860b' }}>PERFECT {r.perfect}</span><span style={{ color: '#3f8f3a' }}>GOOD {r.good}</span><span style={{ color: '#e5484d' }}>MISS {r.miss}</span>
        </div>
        <div style={{ marginTop: 6, color: '#6b6a55' }}>คอมโบสูงสุด {r.maxCombo} · สถิติของคุณ {best.toLocaleString()}</div>
      </div>
      <p style={{ fontSize: 15, opacity: .9 }}>📸 แคปหน้าจอคะแนน แล้วแท็ก <b>@hibimatchacafe</b> 🎄</p>
      <button className="xm-btn xm-red" onClick={onAgain}>🔁 เล่นอีกครั้ง</button>
      <div className="flex gap-3"><button className="xm-btn xm-ghost" onClick={share}>📤 ท้าเพื่อน</button><button className="xm-btn xm-ghost" onClick={onMenu}>🎵 เปลี่ยนเพลง</button></div>
    </div>
  )
}
