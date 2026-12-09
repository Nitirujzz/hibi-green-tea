/** @type {import('tailwindcss').Config} */

// Wish Wall brand colors: each is a CSS variable set per brand (src/lib/wall/brand.ts → brandCssVars),
// written as "r g b" so opacity modifiers like text-w-ink/70 work.
const names = [
  'page', 'ink', 'primary', 'on-primary', 'card', 'border', 'chip', 'accent', 'error',
  'gold', 'gold2', 'gold3', 'gold-text', 'canvas', 'btn-from', 'btn-to', 'wall-bg', 'wall-deep',
  'title-from', 'title-mid', 'title-to',
]
const w = Object.fromEntries(names.map((n) => [n, `rgb(var(--w-${n}) / <alpha-value>)`]))

module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: { extend: { colors: { w } } },
  plugins: [],
}
