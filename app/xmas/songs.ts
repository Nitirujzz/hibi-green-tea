// Public-domain Christmas melodies (traditional), arranged to fit 9 white keys G3–A4.
// Each entry: [key, beats]. key = lane index 0..8 (G3 A3 B3 C4 D4 E4 F4 G4 A4), -1 = rest.
export const KEYS = ['G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4'] as const
export const SOLFEGE = ['ซอล', 'ลา', 'ที', 'โด', 'เร', 'มี', 'ฟา', 'ซอล', 'ลา']
export const FREQ = [196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0]
const k = (n: string) => KEYS.indexOf(n as (typeof KEYS)[number])
type Note = [number, number]
const seq = (s: string): Note[] => s.trim().split(/\s+/).map(t => { const [n, b] = t.split(':'); return [n === 'R' ? -1 : k(n), Number(b)] })

export type Song = { id: string; title: string; th: string; bpm: number; level: 'ง่าย' | 'กลาง' | 'ยาก'; notes: Note[] }

export const SONGS: Song[] = [
  { id: 'jingle', title: 'Jingle Bells', th: 'จิงเกิลเบลล์', bpm: 112, level: 'ง่าย', notes: seq(`
    E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:0.5 E4:4
    F4:1 F4:1 F4:1.5 F4:0.5  F4:1 E4:1 E4:1 E4:0.5 E4:0.5  E4:1 D4:1 D4:1 E4:1  D4:2 G4:2
    E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:0.5 E4:4
    F4:1 F4:1 F4:1.5 F4:0.5  F4:1 E4:1 E4:1 E4:0.5 E4:0.5  G4:1 G4:1 F4:1 D4:1  C4:4`) },
  { id: 'wish', title: 'We Wish You a Merry Christmas', th: 'วีวิชยูอะเมอร์รี่คริสต์มาส', bpm: 132, level: 'กลาง', notes: seq(`
    G3:1  C4:1 C4:0.5 D4:0.5 C4:0.5 B3:0.5  A3:1 A3:1 A3:1
    D4:1 D4:0.5 E4:0.5 D4:0.5 C4:0.5  B3:1 G3:1 G3:1
    E4:1 E4:0.5 F4:0.5 E4:0.5 D4:0.5  C4:1 A3:1 G3:0.5 G3:0.5
    A3:1 D4:1 B3:1  C4:3`) },
  { id: 'deck', title: 'Deck the Halls', th: 'เด็คเดอะฮอลส์', bpm: 120, level: 'กลาง', notes: seq(`
    G4:1.5 F4:0.5 E4:1 D4:1  C4:1 D4:1 E4:1 C4:1
    D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5  C4:1 B3:1 C4:2
    G4:1.5 F4:0.5 E4:1 D4:1  C4:1 D4:1 E4:1 C4:1
    D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5  C4:1 B3:1 C4:2`) },
]
