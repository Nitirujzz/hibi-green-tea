import { Fredoka, Mali, Playfair_Display } from 'next/font/google'
import { brand } from './brand'

// Fonts for the Wish Wall screens (wall, phone, staff, story image).
// Each brand picks a display font; Thai text uses Mali for both.
const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-wall-display',
})

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-wall-display',
})

export const displayFont = brand.fonts === 'tamada' ? fredoka : playfair

export const thaiFont = Mali({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-wall-thai',
})
