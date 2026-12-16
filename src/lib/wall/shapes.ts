import { brand, type BrandShape } from './brand'

// Shapes, colors and limits for the Wish Wall.
// Every path is drawn in a 100 x 100 box.

export type WallShape = BrandShape

// Shapes and base colors come from the brand (see brand.ts)
export const WALL_SHAPES: WallShape[] = brand.shapes
export const WALL_COLORS = brand.colors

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
export const PEN_COLORS = brand.penColors

// Brushes: a plain pen, pattern brushes that stamp along the finger's path, and an eraser
export const BRUSHES = [
  { id: 'pen', label: 'ปากกา', icon: '✏️' },
  { id: 'dots', label: 'จุด', icon: '•••' },
  { id: 'star', label: 'ดาว', icon: '★' },
  { id: 'snow', label: 'หิมะ', icon: '❄' },
  { id: 'heart', label: 'หัวใจ', icon: '♥' },
  brand.id === 'hibi'
    ? ({ id: 'leaf', label: 'ใบชา', icon: '🍃' } as const)
    : ({ id: 'leaf', label: 'ประกาย', icon: '✨' } as const),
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
/**
 * One drawing that has been up the longest swaps out for one waiting off the wall. The pace
 * follows the queue: every waiting drawing should come round within ROTATE_CYCLE_MS (200 guests
 * on a 60-drawing wall: a swap every 3 s), but never faster than ROTATE_MIN_MS or slower than
 * ROTATE_EVERY_MS.
 */
export const ROTATE_EVERY_MS = 9000
export const ROTATE_MIN_MS = 3000
export const ROTATE_CYCLE_MS = 6 * 60 * 1000
/** Every this many ms the wall bursts one drawing it picks at random, so the screen stays lively. */
export const AUTO_BURST_EVERY_MS = 3 * 60 * 1000
/** The title (logo, "Christmas Wish Wall" and its line) fades out this often, so drawings can use the middle... */
export const TITLE_CYCLE_MS = 5 * 60 * 1000
/** ...for this long, then fades back in. */
export const TITLE_OFF_MS = 20 * 1000

export function isValidShape(id: string) {
  return id === FREE_SHAPE_ID || id === SELFIE_SHAPE_ID || WALL_SHAPES.some((s) => s.id === id)
}

export function isValidColor(id: string, shape: string) {
  if (shape === FREE_SHAPE_ID) return id === FREE_COLOR_ID
  return WALL_COLORS.some((c) => c.id === id)
}
