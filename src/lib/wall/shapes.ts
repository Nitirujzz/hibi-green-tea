// Shapes and colors for the Hibi Wish Wall.
// Every path is drawn in a 100 x 100 box.

export type WallShape = {
  id: string
  label: string
  path: string
}

export const WALL_SHAPES: WallShape[] = [
  {
    id: 'cup',
    label: 'ถ้วยชา',
    path: 'M14 30 H86 L80 82 C79 90 72 94 64 94 H36 C28 94 21 90 20 82 Z',
  },
  {
    id: 'leaf',
    label: 'ใบชา',
    path: 'M50 4 C80 20 88 56 56 92 L50 98 L44 92 C12 56 20 20 50 4 Z',
  },
  {
    id: 'teapot',
    label: 'กาน้ำชา',
    path:
      'M30 34 H70 C84 40 88 56 84 70 C80 86 66 94 50 94 C34 94 20 86 16 70 C12 56 16 40 30 34 Z ' +
      'M82 50 L97 32 L95 42 L88 66 Z ' +
      'M18 46 C3 46 3 76 20 76 L20 69 C10 69 10 53 20 53 Z ' +
      'M40 22 H60 L64 34 H36 Z M46 14 H54 V22 H46 Z',
  },
  {
    id: 'mochi',
    label: 'ไดฟุกุ',
    path: 'M8 72 C8 40 30 24 50 24 C70 24 92 40 92 72 C92 86 76 92 50 92 C24 92 8 86 8 72 Z',
  },
  {
    id: 'tree',
    label: 'ต้นคริสต์มาส',
    path:
      'M50 4 L70 30 L62 30 L80 56 L70 56 L92 84 L56 84 L56 97 L44 97 L44 84 L8 84 L30 56 L20 56 L38 30 L30 30 Z',
  },
  {
    id: 'stocking',
    label: 'ถุงเท้า',
    path:
      'M34 6 H66 V56 C68 60 70 64 70 70 C70 86 56 96 40 96 H24 C12 96 6 86 12 78 C16 72 26 70 34 66 Z',
  },
  {
    id: 'ornament',
    label: 'ลูกบอลประดับ',
    path: 'M42 6 H58 V17 H42 Z M50 16 A40 40 0 1 1 49.9 16 Z',
  },
  {
    id: 'star',
    label: 'ดาว',
    path:
      'M50 4 L62 36 L96 37 L69 58 L79 92 L50 72 L21 92 L31 58 L4 37 L38 36 Z',
  },
]

// Base colors for the shape (from the Hibi palette, plus festive red)
export const WALL_COLORS = [
  { id: 'matcha', hex: '#4ade80', label: 'มัทฉะ' },
  { id: 'sencha', hex: '#16a34a', label: 'เซนฉะ' },
  { id: 'gold', hex: '#fbbf24', label: 'ทอง' },
  { id: 'copper', hex: '#c2410c', label: 'ทองแดง' },
  { id: 'red', hex: '#dc2b45', label: 'แดง' },
  { id: 'cream', hex: '#fef7cd', label: 'ครีม' },
]

// "Draw your own" mode: a blank canvas instead of a shape
export const FREE_SHAPE_ID = 'free'
export const FREE_COLOR_ID = 'none'

// "Selfie bauble" mode: the guest's photo inside a Christmas bauble, decorated with the brushes.
// Its color is the bauble's cap and rim, one of WALL_COLORS.
export const SELFIE_SHAPE_ID = 'selfie'
/** The bauble in the 100 x 100 box: the photo circle and the cap on top. */
export const SELFIE_BAUBLE = { cx: 50, cy: 57, r: 38, capTop: 9, capHeight: 12, capWidth: 20 } as const
/** Bump this when the consent text changes, so each row records which text the guest agreed to. */
export const SELFIE_CONSENT_VERSION = '2026-12-v1'
/** Days a selfie is kept before it is deleted (WALL_PHOTO_RETENTION_DAYS overrides on the server). */
export const SELFIE_RETENTION_DAYS = 30

// Pen colors for drawing and decorating
export const PEN_COLORS = [
  '#ffffff',
  '#fef7cd',
  '#fbbf24',
  '#dc2b45',
  '#f9a8d4',
  '#4ade80',
  '#16a34a',
  '#c2410c',
  '#78350f',
]

// Brushes: a plain pen, pattern brushes that stamp along the finger's path, and an eraser
export const BRUSHES = [
  { id: 'pen', label: 'ปากกา', icon: '✏️' },
  { id: 'dots', label: 'จุด', icon: '•••' },
  { id: 'star', label: 'ดาว', icon: '★' },
  { id: 'snow', label: 'หิมะ', icon: '❄' },
  { id: 'heart', label: 'หัวใจ', icon: '♥' },
  { id: 'leaf', label: 'ใบชา', icon: '🍃' },
  { id: 'eraser', label: 'ยางลบ', icon: '⌫' },
] as const
export type BrushId = (typeof BRUSHES)[number]['id']

export const MAX_NAME_LENGTH = 24
/** Longest wish message a guest can type: short enough for two lines under the drawing. */
export const MAX_MESSAGE_LENGTH = 40
/** Longest data URL accepted for an image (about 300 KB of PNG or WebP). */
export const MAX_IMAGE_BYTES = 400_000

/** Drawings on the wall at once (portrait / landscape screen). */
export const MAX_ON_WALL = { portrait: 55, landscape: 60 } as const
/** How many recent drawings the wall loads to rotate older ones back in. */
export const WALL_POOL_SIZE = 300
/** Every this many ms, one drawing that has been up the longest swaps out for an older one. */
export const ROTATE_EVERY_MS = 9000

export function isValidShape(id: string) {
  return id === FREE_SHAPE_ID || id === SELFIE_SHAPE_ID || WALL_SHAPES.some((s) => s.id === id)
}

export function isValidColor(id: string, shape: string) {
  if (shape === FREE_SHAPE_ID) return id === FREE_COLOR_ID
  return WALL_COLORS.some((c) => c.id === id)
}
