import { Mali, Playfair_Display } from 'next/font/google'

// Fonts for the Wish Wall screens (wall, phone, staff, story image)
export const displayFont = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-wall-display',
})

export const thaiFont = Mali({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-wall-thai',
})
