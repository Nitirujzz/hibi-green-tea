// Builds one self-contained HTML page: the real /draw and /wall pages (Tamada brand),
// bundled with an in-page mock of the API, Tailwind CSS inlined, images as data URIs.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const HERE0 = path.dirname(new URL(import.meta.url).pathname)
const REPO = path.resolve(HERE0, '../..')
const HERE = path.dirname(new URL(import.meta.url).pathname)
const OUT = path.join(HERE, 'out')
mkdirSync(OUT, { recursive: true })
const DRAW_URL = process.env.DRAW_URL || ''

const dataUri = (file) => {
  const ext = path.extname(file).slice(1)
  const mime = ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg'
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`
}

const shim = path.join(HERE, 'src/shims.ts')
const plugin = {
  name: 'wall-demo',
  setup(b) {
    b.onResolve({ filter: /^@\/lib\/wall\/(fonts|realtime)$/ }, () => ({ path: shim }))
    b.onResolve({ filter: /^\.\/(fonts|realtime)$/ }, (a) =>
      a.importer.startsWith(path.join(REPO, 'src/lib/wall')) ? { path: shim } : undefined
    )
    b.onResolve({ filter: /^@\// }, async (a) => {
      const r = await b.resolve('./' + a.path.slice(2), { resolveDir: path.join(REPO, 'src'), kind: a.kind })
      return { path: r.path }
    })
    b.onLoad({ filter: /src\/lib\/wall\/brand\.ts$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8')
      s = s.replace(/'\/brands\/tamada\/([\w.-]+)'/g, (_, f) => `'${dataUri(path.join(REPO, 'public/brands/tamada', f))}'`)
      return { contents: s, loader: 'ts' }
    })
    b.onLoad({ filter: /app\/wall\/page\.tsx$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8')
      if (!s.includes('h-[100dvh] w-screen')) throw new Error('wall root class changed')
      s = s.replace('h-[100dvh] w-screen', 'h-full w-full')
      return { contents: s, loader: 'tsx' }
    })
  },
}

const env = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_WALL_BRAND: 'tamada',
  NEXT_PUBLIC_WALL_DRAW_URL: DRAW_URL,
}
const res = await build({
  entryPoints: [path.join(HERE, 'src/entry.tsx')],
  bundle: true,
  write: false,
  format: 'iife',
  minify: true,
  target: 'es2020',
  jsx: 'automatic',
  nodePaths: [path.join(REPO, 'node_modules')],
  define: Object.fromEntries(Object.entries(env).map(([k, v]) => [`process.env.${k}`, JSON.stringify(v)])),
  banner: { js: `var process={env:${JSON.stringify(env)}};` },
  plugins: [plugin],
  logLevel: 'warning',
})
const js = res.outputFiles[0].text

// Tailwind over the real pages plus the demo's own class changes
writeFileSync(path.join(HERE, 'extra.html'), '<div class="h-full w-full"></div>')
writeFileSync(
  path.join(HERE, 'tw.config.cjs'),
  `const base = require('${REPO}/tailwind.config.js');
module.exports = { ...base, content: ['${REPO}/app/**/*.{ts,tsx}', '${REPO}/src/**/*.{ts,tsx}', '${HERE}/extra.html'] }`
)
execFileSync(path.join(REPO, 'node_modules/.bin/tailwindcss'), ['-c', path.join(HERE, 'tw.config.cjs'), '-i', path.join(REPO, 'app/globals.css'), '-o', path.join(HERE, 'tw.css'), '--minify'], { cwd: REPO, stdio: 'inherit' })
const css = readFileSync(path.join(HERE, 'tw.css'), 'utf8')
const shell = readFileSync(path.join(HERE, 'src/shell.css'), 'utf8')

const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tamada Wish Wall ทดลอง</title>
<meta name="claude:search" content="A working demo of a Christmas wish wall for a clinic: guests draw or decorate a shape on a phone screen, write a short wish, and it floats onto a big festive screen with snow, glitter bursts and Christmas music. Includes a selfie mode that puts your face in a cute ghost mascot. Interactive drawing app and digital signage wall, shown side by side.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Mali:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css}</style>
<style>${shell}</style>
</head>
<body>
<div id="root"><p class="boot">กำลังเปิด Wish Wall…</p></div>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`
writeFileSync(path.join(OUT, 'index.html'), html)
console.log('wrote', (html.length / 1024).toFixed(0), 'KB')
