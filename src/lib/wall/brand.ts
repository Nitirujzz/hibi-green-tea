// Brands that can run the Wish Wall. One code base, one site per brand:
// each Vercel project picks its brand with NEXT_PUBLIC_WALL_BRAND (default "hibi").
// A brand sets the look (colors, fonts, images, mascot), the words, the shapes to decorate,
// and where its data lives in Supabase (its own table and bucket, so brands never mix).

export type BrandShape = { id: string; label: string; path: string }
export type BrandColor = { id: string; hex: string; label: string }

/** Theme colors as hex. They become CSS variables (see brandCssVars) used by the Tailwind "w-*" colors. */
export type BrandTheme = {
  page: string // phone page background
  ink: string // main text
  primary: string // headings, active chips
  onPrimary: string // text on primary / on the wall
  card: string // cards on the phone
  border: string // card borders
  chip: string // inactive chips and buttons
  accent: string // first word of the title, badges
  error: string
  gold: string // highlight on dark surfaces (wall text, rings)
  gold2: string // soft rings and borders
  gold3: string // small icons
  goldText: string // small caps line, labels
  canvas: string // the drawing board (same tone as the wall)
  btnFrom: string // main button gradient
  btnTo: string
  wallBg: string // wall color behind the background image
  wallDeep: string // dark tone on the wall (vignette, badge)
  titleFrom: string // wall title gradient
  titleMid: string
  titleTo: string
}

export type Brand = {
  id: string
  name: string // "Hibi Green Tea"
  shortName: string // "Hibi"
  /** Who keeps the data, for the PDPA consent text. */
  controller: string
  /** "ในร้าน" or "ในคลินิก": where the screen is. */
  place: string
  /** The small line above the title (when there is no logo image). */
  kicker: string
  /** Logo image shown above the title on the wall and the phone (optional). */
  logo?: { src: string; width: number; height: number }
  title: [string, string] // ["Christmas", "Wish Wall"]
  /** Title font style on the wall: italic serif for Hibi, upright rounded for Tamada. */
  titleItalic: boolean
  subtitle: string // under the title on the phone
  hashtag: string
  table: string
  bucket: string
  /** wallLandscape: optional wide background for a landscape screen (else wall is used, cropped). */
  images: { wall: string; wallLandscape?: string; phone: string; story: string; storyHasCard: boolean }
  /** Mascot poses (transparent PNG/WebP). Optional. */
  mascot?: { wave: string; cheer: string; peek: string; heart: string }
  stickerOutline: string // cream border around free drawings
  shapes: BrandShape[]
  colors: BrandColor[]
  penColors: string[]
  /**
   * Selfie mode. frame "bauble": the photo in a Christmas bauble (the color is its rim and cap).
   * frame "tama": the photo is the face of the Tama ghost mascot (the color is its body).
   */
  selfie: {
    enabled: boolean
    rimColorId: string
    frame: 'bauble' | 'tama'
    title: string // card title
    short: string // badge while decorating (fits one line)
    desc: string // card line under the title
    hint: string // under the canvas while decorating
    colorLabel: string // label of the color row
  }
  theme: BrandTheme
  fonts: 'hibi' | 'tamada'
}

const HIBI: Brand = {
  id: 'hibi',
  name: 'Hibi Green Tea',
  shortName: 'Hibi',
  controller: 'ร้าน Hibi Green Tea',
  place: 'ในร้าน',
  kicker: '✦ Hibi Green Tea ✦',
  title: ['Christmas', 'Wish Wall'],
  titleItalic: true,
  subtitle: 'วาดความสุขของคุณ แล้วส่งขึ้นจอในร้าน 🎄',
  hashtag: '#HibiWishWall',
  table: 'hibi_wall_drawings',
  bucket: 'hibi-wall',
  images: { wall: '/wall/bg-wall.webp', phone: '/wall/bg-phone.webp', story: '/wall/story-frame.webp', storyHasCard: true },
  stickerOutline: '#fef7cd',
  shapes: [
    { id: 'cup', label: 'ถ้วยชา', path: 'M14 30 H86 L80 82 C79 90 72 94 64 94 H36 C28 94 21 90 20 82 Z' },
    { id: 'leaf', label: 'ใบชา', path: 'M50 4 C80 20 88 56 56 92 L50 98 L44 92 C12 56 20 20 50 4 Z' },
    {
      id: 'teapot',
      label: 'กาน้ำชา',
      path:
        'M30 34 H70 C84 40 88 56 84 70 C80 86 66 94 50 94 C34 94 20 86 16 70 C12 56 16 40 30 34 Z ' +
        'M82 50 L97 32 L95 42 L88 66 Z ' +
        'M18 46 C3 46 3 76 20 76 L20 69 C10 69 10 53 20 53 Z ' +
        'M40 22 H60 L64 34 H36 Z M46 14 H54 V22 H46 Z',
    },
    { id: 'mochi', label: 'ไดฟุกุ', path: 'M8 72 C8 40 30 24 50 24 C70 24 92 40 92 72 C92 86 76 92 50 92 C24 92 8 86 8 72 Z' },
    {
      id: 'tree',
      label: 'ต้นคริสต์มาส',
      path: 'M50 4 L70 30 L62 30 L80 56 L70 56 L92 84 L56 84 L56 97 L44 97 L44 84 L8 84 L30 56 L20 56 L38 30 L30 30 Z',
    },
    {
      id: 'stocking',
      label: 'ถุงเท้า',
      path: 'M34 6 H66 V56 C68 60 70 64 70 70 C70 86 56 96 40 96 H24 C12 96 6 86 12 78 C16 72 26 70 34 66 Z',
    },
    { id: 'ornament', label: 'ลูกบอลประดับ', path: 'M42 6 H58 V17 H42 Z M50 16 A40 40 0 1 1 49.9 16 Z' },
    { id: 'star', label: 'ดาว', path: 'M50 4 L62 36 L96 37 L69 58 L79 92 L50 72 L21 92 L31 58 L4 37 L38 36 Z' },
  ],
  colors: [
    { id: 'matcha', hex: '#4ade80', label: 'มัทฉะ' },
    { id: 'sencha', hex: '#16a34a', label: 'เซนฉะ' },
    { id: 'gold', hex: '#fbbf24', label: 'ทอง' },
    { id: 'copper', hex: '#c2410c', label: 'ทองแดง' },
    { id: 'red', hex: '#dc2b45', label: 'แดง' },
    { id: 'cream', hex: '#fef7cd', label: 'ครีม' },
  ],
  penColors: ['#ffffff', '#fef7cd', '#fbbf24', '#dc2b45', '#f9a8d4', '#4ade80', '#16a34a', '#c2410c', '#78350f'],
  selfie: {
    enabled: true,
    rimColorId: 'gold',
    frame: 'bauble',
    title: 'ลูกบอลหน้าฉัน',
    short: 'ลูกบอลหน้าฉัน',
    desc: 'ถ่ายเซลฟี่ แล้ววาดหมวกซานต้า หนวด เขากวางทับได้เลย',
    hint: 'ลองวาดหมวกซานต้า 🎅 หนวด หรือเขากวางทับรูปดูสิ',
    colorLabel: 'สีขอบ',
  },
  theme: {
    page: '#f7f1e3',
    ink: '#1f3a2b',
    primary: '#2f6b45',
    onPrimary: '#fdf6e3',
    card: '#fffaf0',
    border: '#e6d6ad',
    chip: '#f3ead3',
    accent: '#c8463d',
    error: '#a8342c',
    gold: '#f2cf74',
    gold2: '#d9b35a',
    gold3: '#c9a24a',
    goldText: '#b8862b',
    canvas: '#174a2e',
    btnFrom: '#3d8256',
    btnTo: '#2a5f3e',
    wallBg: '#10301f',
    wallDeep: '#06170d',
    titleFrom: '#fff3c4',
    titleMid: '#f2cf74',
    titleTo: '#c7962f',
  },
  fonts: 'hibi',
}

// Tamada Clinic (ธรรมดาคลินิก), from the TMD brand guideline: warm brown, dark brown and ivory,
// with butter cream, soft/dusty pink and sky blue as accents, and the TAMA ghost mascot.
const TAMADA: Brand = {
  id: 'tamada',
  name: 'Tamada Clinic',
  shortName: 'Tamada',
  controller: 'Tamada Clinic (ธรรมดาคลินิก)',
  place: 'ในคลินิก',
  kicker: '✦ TAMADA CLINIC ✦',
  logo: { src: '/brands/tamada/logo.webp', width: 1200, height: 328 },
  title: ['Christmas', 'Wish Wall'],
  titleItalic: false,
  subtitle: 'วาดความสุข ส่งคำอวยพร ขึ้นจอที่คลินิก ✨',
  hashtag: '#TamadaWishWall',
  table: 'tamada_wall_drawings',
  bucket: 'tamada-wall',
  images: {
    wall: '/brands/tamada/bg-wall.webp',
    wallLandscape: '/brands/tamada/bg-wall-landscape.webp',
    phone: '/brands/tamada/bg-phone.webp',
    story: '/brands/tamada/bg-story.webp',
    storyHasCard: false,
  },
  mascot: {
    wave: '/brands/tamada/tama-wave.webp',
    cheer: '/brands/tamada/tama-cheer.webp',
    peek: '/brands/tamada/tama-peek.webp',
    heart: '/brands/tamada/tama-heart.webp',
  },
  stickerOutline: '#f9f6ef',
  shapes: [
    {
      id: 'tama',
      label: 'ทามะ',
      path:
        'M50 6 C74 6 86 26 86 50 L86 86 C82 94 76 88 72 94 C68 99 62 91 58 96 C54 100 48 91 44 96 ' +
        'C40 100 34 91 30 96 C24 100 18 90 14 92 L14 50 C14 26 26 6 50 6 Z',
    },
    {
      id: 'heart',
      label: 'หัวใจ',
      path: 'M50 90 C20 70 6 52 6 34 C6 18 18 8 31 8 C40 8 46 13 50 20 C54 13 60 8 69 8 C82 8 94 18 94 34 C94 52 80 70 50 90 Z',
    },
    { id: 'sparkle', label: 'วิ้งค์', path: 'M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4 Z' },
    { id: 'drop', label: 'หยดน้ำ', path: 'M50 4 C62 24 84 44 84 64 C84 83 68 96 50 96 C32 96 16 83 16 64 C16 44 38 24 50 4 Z' },
    {
      id: 'bow',
      label: 'โบว์',
      path:
        'M50 46 C40 26 12 14 8 30 C4 46 10 60 26 58 C36 57 44 52 50 46 Z ' +
        'M50 46 C60 26 88 14 92 30 C96 46 90 60 74 58 C64 57 56 52 50 46 Z ' +
        'M43 39 H57 V55 H43 Z M45 53 L33 92 L42 88 L50 60 Z M55 53 L67 92 L58 88 L50 60 Z',
    },
    { id: 'mirror', label: 'กระจก', path: 'M50 4 A32 32 0 1 1 49.9 4 Z M43 64 H57 V94 C57 97 54 98 50 98 C46 98 43 97 43 94 Z' },
    {
      id: 'tree',
      label: 'ต้นคริสต์มาส',
      path: 'M50 4 L70 30 L62 30 L80 56 L70 56 L92 84 L56 84 L56 97 L44 97 L44 84 L8 84 L30 56 L20 56 L38 30 L30 30 Z',
    },
    {
      id: 'gift',
      label: 'ของขวัญ',
      path:
        'M12 42 H88 V94 H12 Z M8 28 H92 V44 H8 Z ' +
        'M50 28 C40 8 20 10 25 22 C28 28 40 28 50 28 Z M50 28 C60 8 80 10 75 22 C72 28 60 28 50 28 Z',
    },
  ],
  colors: [
    { id: 'ivory', hex: '#f9f6ef', label: 'ไอวอรี่' },
    { id: 'butter', hex: '#fff294', label: 'บัตเตอร์' },
    { id: 'softpink', hex: '#fccae6', label: 'ชมพูอ่อน' },
    { id: 'pink', hex: '#ff7dbe', label: 'ชมพู' },
    { id: 'sky', hex: '#e3f6ff', label: 'ฟ้า' },
    { id: 'cocoa', hex: '#3f291b', label: 'โกโก้' },
  ],
  penColors: ['#ffffff', '#f9f6ef', '#fff294', '#ff7dbe', '#fccae6', '#e3f6ff', '#d6b99d', '#a78a69', '#3f291b'],
  selfie: {
    enabled: true,
    rimColorId: 'ivory',
    frame: 'tama',
    title: 'เมื่อฉันเป็นน้องทามะ',
    short: 'น้องทามะของฉัน',
    desc: 'ถ่ายเซลฟี่ แปลงร่างเป็นน้องทามะ เลือกสีตัว แล้วแต่งได้ตามใจ',
    hint: 'เลือกสีตัวน้องทามะ แล้ววาดหมวกซานต้า 🎅 โบว์ หรือแก้มแดงดูสิ',
    colorLabel: 'สีตัว',
  },
  theme: {
    page: '#f9f6ef',
    ink: '#3f291b',
    primary: '#3f291b',
    onPrimary: '#f9f6ef',
    card: '#fffdf8',
    border: '#e7d6c2',
    chip: '#f3e9dc',
    accent: '#ff7dbe',
    error: '#c2416e',
    gold: '#fff294',
    gold2: '#d6b99d',
    gold3: '#a78a69',
    goldText: '#a78a69',
    canvas: '#a78a69',
    btnFrom: '#6b4c35',
    btnTo: '#3f291b',
    wallBg: '#5e2522',
    wallDeep: '#3f291b',
    titleFrom: '#ffffff',
    titleMid: '#fff9c5',
    titleTo: '#fccae6',
  },
  fonts: 'tamada',
}

const BRANDS: Record<string, Brand> = { hibi: HIBI, tamada: TAMADA }

/** The brand this site runs as (NEXT_PUBLIC_WALL_BRAND, set at build time). */
export const brand: Brand = BRANDS[(process.env.NEXT_PUBLIC_WALL_BRAND || 'hibi').toLowerCase()] ?? HIBI

function channels(hex: string) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

const VAR_NAMES: Record<keyof BrandTheme, string> = {
  page: 'page',
  ink: 'ink',
  primary: 'primary',
  onPrimary: 'on-primary',
  card: 'card',
  border: 'border',
  chip: 'chip',
  accent: 'accent',
  error: 'error',
  gold: 'gold',
  gold2: 'gold2',
  gold3: 'gold3',
  goldText: 'gold-text',
  canvas: 'canvas',
  btnFrom: 'btn-from',
  btnTo: 'btn-to',
  wallBg: 'wall-bg',
  wallDeep: 'wall-deep',
  titleFrom: 'title-from',
  titleMid: 'title-mid',
  titleTo: 'title-to',
}

/** CSS that sets the brand's theme variables (as "r g b", so Tailwind opacity modifiers work). */
export function brandCssVars(b: Brand = brand) {
  const decls = (Object.keys(VAR_NAMES) as (keyof BrandTheme)[]).map((k) => `--w-${VAR_NAMES[k]}:${channels(b.theme[k])};`)
  return `:root{${decls.join('')}}`
}

/** Theme variable names, for tailwind.config.js. */
export const THEME_VAR_NAMES = Object.values(VAR_NAMES)

/** "#rrggbb" + alpha → "rgba(r,g,b,a)", for canvas drawing and inline styles. */
export function hexA(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}
