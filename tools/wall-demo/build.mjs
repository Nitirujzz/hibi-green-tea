// Builds one self-contained HTML page: the real /draw and /wall pages (BRAND=tamada or kogc),
// bundled with an in-page mock of the API, Tailwind CSS inlined, images as data URIs.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const HERE0 = path.dirname(new URL(import.meta.url).pathname)
const REPO = path.resolve(HERE0, '../..')
const HERE = path.dirname(new URL(import.meta.url).pathname)
const BRAND = process.env.BRAND || 'tamada'
const OUT = path.join(HERE, 'out', BRAND)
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
      s = s.replace(new RegExp(`'/brands/${BRAND}/([\\w.-]+)'`, 'g'), (_, f) => `'${dataUri(path.join(REPO, 'public/brands', BRAND, f))}'`)
      return { contents: s, loader: 'ts' }
    })
    // the lamb poses' files, inlined (only the KOGC brand uses them)
    b.onLoad({ filter: /src\/lib\/wall\/lamb-poses\.ts$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8')
      if (BRAND === 'kogc') {
        const dir = path.join(REPO, 'public/brands/kogc/lambs')
        const ids = [...s.matchAll(/id: '([\w-]+)'/g)].map((m) => m[1])
        const map = Object.fromEntries(ids.flatMap((id) => [[id, dataUri(path.join(dir, `${id}.webp`))], [`${id}-wool`, dataUri(path.join(dir, `${id}-wool.png`))]]))
        s += `\nconst INLINE: Record<string, string> = ${JSON.stringify(map)}\nexport function lambArtSrcInline(id: string, wool: boolean) { return INLINE[wool ? id + '-wool' : id] }\n`
        s = s.replace('export function lambArtSrc(', 'export const lambArtSrc = (id: string, wool: boolean) => lambArtSrcInline(id, wool)\nfunction lambArtSrcFile(')
      }
      return { contents: s, loader: 'ts' }
    })
    // saving the booth's JPG and GIF (and the story picture) goes through the artifact's
    // downloads capability: a page in the viewer cannot download a file itself
    b.onLoad({ filter: /src\/lib\/wall\/booth\.ts$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8')
      const head = 'export async function saveFile(blob: Blob, name: string) {'
      if (!s.includes(head)) throw new Error('saveFile changed')
      s = s.replace(
        head,
        `const demoDownloads: Promise<any> = (async () => {
  const c = (window as any).claude
  return c?.use ? c.use('downloads').catch(() => null) : null
})()
export async function saveFile(blob: Blob, name: string) {
  const dl = await demoDownloads
  if (!dl) return saveFileInPage(blob, name)
  try {
    await dl.save({ filename: name, data: blob })
    return true
  } catch {
    return false
  }
}
;(window as any).__demoSave = saveFile
async function saveFileInPage(blob: Blob, name: string) {`
      )
      return { contents: s, loader: 'ts' }
    })
    b.onLoad({ filter: /app\/draw\/page\.tsx$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8')
      const share = "if (navigator.canShare?.({ files: [file] })) {"
      if (!s.includes(share)) throw new Error('story share changed')
      s = s.replace(share, "if ((window as any).__demoSave) await (window as any).__demoSave(s.blob, file.name)\n      else if (navigator.canShare?.({ files: [file] })) {")
      return { contents: s, loader: 'tsx' }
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
  NEXT_PUBLIC_WALL_BRAND: BRAND,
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

const META = {
  tamada: {
    title: 'Tamada Wish Wall ทดลอง',
    search: 'A working demo of a Christmas wish wall for a clinic: guests draw or decorate a shape on a phone screen, write a short wish, and it floats onto a big festive screen with snow, glitter bursts and Christmas music. Includes a selfie mode that puts your face in a cute ghost mascot. Interactive drawing app and digital signage wall, shown side by side.',
  },
  kogc: {
    title: 'Christmas Meadow of Blessings ทดลอง',
    search: 'A working demo of a church Christmas wish wall, Meadow of Blessings: guests take a framed 4-shot photo, save it as a picture and a GIF, put their face into a cute lamb in a pose and wool colour they pick, write a blessing, and the lamb walks onto a big starry meadow screen. Drawing app and digital signage wall, shown side by side.',
  },
}[BRAND]
const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${META.title}</title>
<meta name="claude:search" content="${META.search}">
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
