// Christmas music and sound effects for the Wish Wall, made in the browser with Web Audio.
// No audio files: a music-box plays public-domain carols (Jingle Bells, We Wish You a
// Merry Christmas, Deck the Halls) with soft sleigh bells, in a small reverb.
// Browsers only allow sound after the user clicks or presses a key on the page, so the
// wall calls unlock() from its "sound" button (and from any click or key press).

type Note = [string | null, number] // [note like "E5" or null for a rest, length in beats]

const SONGS: { bpm: number; beatsPerBar: number; notes: Note[] }[] = [
  {
    // Jingle Bells (James Lord Pierpont, 1857)
    bpm: 132,
    beatsPerBar: 4,
    notes: [
      ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2],
      ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
      ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2],
      ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4],
      [null, 4],
    ],
  },
  {
    // We Wish You a Merry Christmas (traditional English carol)
    bpm: 150,
    beatsPerBar: 3,
    notes: [
      ['D5', 1],
      ['G5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 0.5], ['E5', 1], ['E5', 1], ['E5', 1],
      ['A5', 1], ['A5', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 1], ['D5', 1], ['D5', 1],
      ['B5', 1], ['B5', 0.5], ['C6', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1], ['D5', 0.5], ['D5', 0.5],
      ['E5', 1], ['A5', 1], ['F#5', 1], ['G5', 2],
      [null, 4],
    ],
  },
  {
    // Deck the Halls (traditional Welsh melody)
    bpm: 120,
    beatsPerBar: 4,
    notes: [
      ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 1], ['C5', 2],
      ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 1], ['C5', 2],
      ['D5', 1.5], ['E5', 0.5], ['F5', 1], ['D5', 1], ['E5', 1.5], ['F5', 0.5], ['G5', 1], ['D5', 1],
      ['E5', 0.5], ['F#5', 0.5], ['G5', 1], ['A5', 0.5], ['B5', 0.5], ['C6', 1], ['B5', 1], ['A5', 1], ['G5', 2],
      ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['A5', 0.5], ['A5', 0.5], ['A5', 0.5], ['A5', 0.5], ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 2],
      [null, 4],
    ],
  },
]

const NOTE_INDEX: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
function freq(note: string) {
  const m = /^([A-G]#?)(\d)$/.exec(note)!
  const midi = (Number(m[2]) + 1) * 12 + NOTE_INDEX[m[1]]
  return 440 * Math.pow(2, (midi - 69) / 12)
}

class WallSound {
  private ctx: AudioContext | null = null
  private musicGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private wet: GainNode | null = null
  private noise: AudioBuffer | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private song = 0
  private noteIndex = 0
  private nextTime = 0
  private beatInBar = 0
  musicOn = false
  sfxOn = false

  /** Create the audio graph. Must run inside a click or key handler the first time. */
  unlock() {
    if (typeof window === 'undefined') return false
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return false
      const ctx = new AC()
      this.ctx = ctx
      const master = ctx.createGain()
      master.gain.value = 0.9
      master.connect(ctx.destination)
      // small hall: a convolver with a decaying noise impulse
      const len = Math.floor(ctx.sampleRate * 1.8)
      const ir = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
      }
      const verb = ctx.createConvolver()
      verb.buffer = ir
      this.wet = ctx.createGain()
      this.wet.gain.value = 0.28
      this.wet.connect(verb)
      verb.connect(master)
      this.musicGain = ctx.createGain()
      this.musicGain.gain.value = 0
      this.musicGain.connect(master)
      this.musicGain.connect(this.wet)
      this.sfxGain = ctx.createGain()
      this.sfxGain.gain.value = 0.55
      this.sfxGain.connect(master)
      this.sfxGain.connect(this.wet)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const n = this.noise.getChannelData(0)
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return true
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running'
  }

  setMusic(on: boolean) {
    this.musicOn = on
    if (!this.ctx || !this.musicGain) return
    const t = this.ctx.currentTime
    this.musicGain.gain.cancelScheduledValues(t)
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t)
    this.musicGain.gain.linearRampToValueAtTime(on ? 0.32 : 0, t + 1.2)
    if (on && !this.timer) {
      this.nextTime = t + 0.2
      this.timer = setInterval(() => this.schedule(), 100)
    }
    if (!on && this.timer) {
      const stop = this.timer
      this.timer = null
      setTimeout(() => clearInterval(stop), 1300)
    }
  }

  setSfx(on: boolean) {
    this.sfxOn = on
  }

  // Lookahead scheduler: queue the notes of the next half second
  private schedule() {
    const ctx = this.ctx
    if (!ctx || !this.musicOn) return
    while (this.nextTime < ctx.currentTime + 0.5) {
      const song = SONGS[this.song]
      const beat = 60 / song.bpm
      const [note, beats] = song.notes[this.noteIndex]
      if (note) {
        this.musicBox(freq(note), this.nextTime, Math.min(1.6, beats * beat + 0.4), 0.5)
        // a quiet lower note on each bar's first beat gives it some body
        if (this.beatInBar === 0) this.musicBox(freq(note) / 2, this.nextTime, 1.4, 0.22)
      }
      // sleigh bells on the beat (and softly on the off-beat)
      for (let b = 0; b < beats; b += 0.5) {
        const onBeat = (this.beatInBar + b) % 1 === 0
        this.sleighBell(this.nextTime + b * beat, onBeat ? 0.08 : 0.035)
      }
      this.beatInBar = (this.beatInBar + beats) % song.beatsPerBar
      this.nextTime += beats * beat
      this.noteIndex++
      if (this.noteIndex >= song.notes.length) {
        this.noteIndex = 0
        this.beatInBar = 0
        this.song = (this.song + 1) % SONGS.length
        this.nextTime += 1.2 // a short breath between songs
      }
    }
  }

  // A bell-like tone: a sine with a quick inharmonic shimmer, fading out
  private musicBox(f: number, t: number, dur: number, vol: number, out: AudioNode | null = this.musicGain) {
    const ctx = this.ctx
    if (!ctx || !out) return
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    g.connect(out)
    const partials: [number, number][] = [[1, 1], [2, 0.32], [3.01, 0.12], [5.4, 0.05]]
    for (const [ratio, amp] of partials) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f * ratio
      const pg = ctx.createGain()
      pg.gain.value = amp
      // higher partials die away faster, like a struck metal tine
      if (ratio > 1) {
        pg.gain.setValueAtTime(amp, t)
        pg.gain.exponentialRampToValueAtTime(0.0001, t + dur / (ratio * 0.9))
      }
      o.connect(pg)
      pg.connect(g)
      o.start(t)
      o.stop(t + dur + 0.05)
    }
  }

  // A short burst of bright noise: one shake of sleigh bells
  private sleighBell(t: number, vol: number, out: AudioNode | null = this.musicGain) {
    const ctx = this.ctx
    if (!ctx || !out || !this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 7000
    const bp = ctx.createBiquadFilter()
    bp.type = 'peaking'
    bp.frequency.value = 9500
    bp.gain.value = 8
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    src.connect(hp)
    hp.connect(bp)
    bp.connect(g)
    g.connect(out)
    src.start(t, Math.random() * 0.8, 0.15)
  }

  /** A new drawing arrives: sleigh bells and a rising twinkle. */
  arrive() {
    const ctx = this.ctx
    if (!ctx || !this.sfxOn || !this.ready) return
    const t = ctx.currentTime + 0.02
    for (let i = 0; i < 6; i++) this.sleighBell(t + i * 0.07, 0.22 - i * 0.025, this.sfxGain)
    ;['C6', 'E6', 'G6', 'C7'].forEach((n, i) => this.musicBox(freq(n), t + 0.1 + i * 0.09, 1.2, 0.35, this.sfxGain))
  }

  /** A drawing bursts into glitter: a whoosh and a shower of sparkles. */
  burst() {
    const ctx = this.ctx
    if (!ctx || !this.sfxOn || !this.ready || !this.noise || !this.sfxGain) return
    const t = ctx.currentTime + 0.02
    // whoosh: noise through a sweeping band-pass
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.2
    bp.frequency.setValueAtTime(600, t)
    bp.frequency.exponentialRampToValueAtTime(6000, t + 0.35)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
    src.connect(bp)
    bp.connect(g)
    g.connect(this.sfxGain)
    src.start(t, 0, 0.5)
    // sparkles: quick random high bells
    const scale = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'E7', 'G7']
    for (let i = 0; i < 14; i++) {
      const n = scale[Math.floor(Math.random() * scale.length)]
      this.musicBox(freq(n), t + 0.15 + i * 0.06 + Math.random() * 0.03, 0.9, 0.18, this.sfxGain)
    }
  }

  /** Phone: the drawing was sent. */
  sent() {
    const ctx = this.ctx
    if (!ctx || !this.ready) return
    const t = ctx.currentTime + 0.02
    for (let i = 0; i < 4; i++) this.sleighBell(t + i * 0.06, 0.2, this.sfxGain)
    ;['G5', 'C6', 'E6', 'G6'].forEach((n, i) => this.musicBox(freq(n), t + i * 0.1, 1.3, 0.4, this.sfxGain))
  }
}

/** One shared player for the page. */
export const wallSound = new WallSound()
