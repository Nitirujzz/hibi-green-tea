// node render.mjs            render everything into out/
// node render.mjs --sheet    contact sheets only (out/sheets)      --only <text>  one clip
import { createRequire } from 'node:module'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const dir = path.dirname(fileURLToPath(import.meta.url)), out = p => path.join(dir, 'out', p)
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true }
const FPS = 30, only = arg('--only')
const b = await chromium.launch({ args: ['--allow-file-access-from-files'] })
const open = async () => { const p = await b.newPage(); p.on('pageerror', e => { console.error(e); process.exit(1) }); await p.goto('file://' + dir + '/index.html'); await p.evaluate(() => ready); return p }
const pages = await Promise.all([1, 2, 3, 4].map(open))
const list = (await pages[0].evaluate(() => list)).filter(x => !only || x.name.includes(only))
const get = async (pg, n, t, o) => Buffer.from(await pg.evaluate(([n, t, o]) => grab(n, t, o), [n, t, o]), 'base64')
if (process.argv.includes('--sheet')) {
  mkdirSync(out('sheets'), { recursive: true })
  for (const x of list) {
    const N = x.demo ? 24 : 10, f = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-i', '-', '-vf', `scale=270:-1,tile=${x.demo ? 8 : 10}x${N / (x.demo ? 8 : 10)}:padding=6`, '-frames:v', '1', out(`sheets/${x.name}.png`)], { stdio: ['pipe', 'inherit', 'inherit'] })
    for (let i = 0; i < N; i++) f.stdin.write(await get(pages[0], x.name, x.dur * (i + .5) / N, { bg: x.opaque ? null : x.name.startsWith('01') ? '#F5F0E4' : '#77706a' }))
    f.stdin.end(); await new Promise(r => f.on('close', r)); console.log(x.name)
  }
  await b.close(); process.exit()
}
for (const d of ['1_overlay_alpha_mov', '2_blank_alpha_mov', '3_bluescreen_mp4', '4_full_mp4']) mkdirSync(out(d), { recursive: true })
const tag = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
const M = 'scale=out_color_matrix=bt709:out_range=tv'
const h264 = ['-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', ...tag]
const prores = ['-vf', M, '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-alpha_bits', '16', '-vendor', 'apl0', '-qscale:v', '7', ...tag]
async function clip(x, o, outs) {
  const f = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'png', '-i', '-', ...outs.flat()].map(String), { stdio: ['pipe', 'inherit', 'inherit'] })
  const n = Math.round(x.dur * FPS)
  for (let i = 0; i < n; i += pages.length) for (const buf of await Promise.all(pages.map((p, j) => i + j < n ? get(p, x.name, (i + j) / FPS, o) : null))) if (buf) if (!f.stdin.write(buf)) await new Promise(r => f.stdin.once('drain', r))
  f.stdin.end(); const code = await new Promise(r => f.on('close', r)); if (code) throw new Error(x.name)
  console.log('ok', x.name, JSON.stringify(o))
}
for (const x of list) {
  if (x.opaque) { await clip(x, {}, [['-vf', M, ...h264, out(`4_full_mp4/${x.name}.mp4`)]]); continue }
  await clip(x, {}, [[...prores, out(`1_overlay_alpha_mov/${x.name}.mov`)]])
  await clip(x, { bg: '#0000FF' }, [['-vf', M, ...h264, out(`3_bluescreen_mp4/${x.name}.mp4`)]])
  if (x.blank) await clip(x, { blank: true }, [[...prores, out(`2_blank_alpha_mov/${x.name}_blank.mov`)]])
  if (x.name.startsWith('01')) await clip(x, { bg: '#F5F0E4' }, [['-vf', M, ...h264, out(`4_full_mp4/${x.name}.mp4`)]])
}
await b.close()
