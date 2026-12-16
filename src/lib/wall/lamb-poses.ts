// Lamb poses for the lamb selfie, drawn with Higgsfield. Each pose has two files in LAMB_ART_DIR:
// <id>.webp (the lamb, with a transparent hole for the face) and <id>-wool.png (where the wool
// is, to tint it the chosen colour). w, h: the art's size in px; face: the hole's box as
// fractions of the art. Made by tools/lamb-poses/proc.py from the generated pictures.
export const LAMB_ART_DIR = '/brands/kogc/lambs'

/** The file for a pose: its art, or (wool) its wool mask. */
export function lambArtSrc(id: string, wool: boolean): string {
  return `${LAMB_ART_DIR}/${id}${wool ? '-wool.png' : '.webp'}`
}

export type LambPoseArt = { id: string; label: string; w: number; h: number; face: { x: number; y: number; w: number; h: number } }

export const LAMB_POSES: LambPoseArt[] = [
  { id: 'wave', label: 'โบกมือ', w: 548, h: 609, face: { x: 0.2336, y: 0.2184, w: 0.5255, h: 0.3284 } },
  { id: 'heart', label: 'กอดหัวใจ', w: 549, h: 610, face: { x: 0.2368, y: 0.223, w: 0.5191, h: 0.3246 } },
  { id: 'bell', label: 'กระดิ่ง', w: 548, h: 610, face: { x: 0.2336, y: 0.2197, w: 0.5255, h: 0.3262 } },
  { id: 'gift', label: 'ของขวัญ', w: 547, h: 611, face: { x: 0.234, y: 0.2209, w: 0.5265, h: 0.3273 } },
  { id: 'cocoa', label: 'โกโก้', w: 548, h: 610, face: { x: 0.2336, y: 0.2197, w: 0.5255, h: 0.3311 } },
  { id: 'santa', label: 'ซานต้า', w: 488, h: 626, face: { x: 0.2398, y: 0.2827, w: 0.5143, h: 0.2875 } },
  { id: 'star', label: 'ชูดาว', w: 569, h: 611, face: { x: 0.2285, y: 0.2226, w: 0.4833, h: 0.3273 } },
]
