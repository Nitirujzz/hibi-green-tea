"""Staff skit #3 (Dec 2026): picky customer order vs the barista's inner thoughts -> "ผมเองครับ".
Hook = flash-forward of "เมื่อกี้ว่าไงนะฮะ / หนูไม่ได้พูดค่ะ" + rewind, order checklist stickers, punch-ins,
tightened pacing (x1.12 order, x1.1 inner thoughts, dead air cut), SFX only (source already has its own audio).
usage: python3 build.py <source.mp4> <workdir>   -> ../out/staff_skit3.mp4
"""
import sys, os, json, subprocess, numpy as np, scipy.io.wavfile as wf

SRC, WK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'out'); STK = os.path.join(HERE, '..', 'stickers')
os.makedirs(WK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
FPS, SR = 30, 48000
run = lambda c: subprocess.run(c, check=True)

# source is 720x1280 SDR with burned-in subtitles at y~930-1010 -> keep zoom modest so they stay on screen
SEGS = [
    dict(a=47.20, b=50.80, z0=1.00, z1=1.06, punch=[47.75, 49.50]),                 # 0 HOOK flash-forward
    dict(a=47.20, b=50.80, speed=3.0, rev=True, mute=True, z0=1.06, z1=1.0, grey=True),  # 1 rewind
    dict(a=0.80, b=2.60, z0=1.00, z1=1.08),                                          # 2 storefront + สวัสดีค่ะ
    dict(a=2.60, b=11.00, speed=1.12, z0=1.00, z1=1.05, punch=[3.0, 6.0, 9.4]),      # 3 order A
    dict(a=11.00, b=19.00, speed=1.12, z0=1.10, z1=1.14, cy=.45, punch=[12.0, 14.0]),  # 4 order B (tighter framing)
    dict(a=19.00, b=28.00, speed=1.12, z0=1.00, z1=1.06, punch=[19.2, 22.0, 24.4]),  # 5 order C
    dict(a=28.00, b=34.88, speed=1.10, z0=1.00, z1=1.08),                            # 6 inner thoughts A
    dict(a=36.12, b=45.60, speed=1.10, z0=1.04, z1=1.12),                            # 7 inner thoughts B (silence cut)
    dict(a=45.60, b=51.40, z0=1.00, z1=1.05, punch=[47.75, 49.50]),                  # 8 back to reality
    dict(a=52.30, b=54.97, z0=1.22, z1=1.00, punch=[54.00]),                         # 9 "ผมเองครับ" zoom-out reveal
]
CUES = [(0, 47.20, 'whoosh', .4), (0, 47.75, 'scratch', .7), (0, 49.50, 'pop', .4), (1, 50.80, 'rewind', .8),
        (2, 0.80, 'whoosh', .45), (3, 3.0, 'pop', .45), (3, 6.0, 'pop', .45), (3, 9.4, 'pop', .45),
        (4, 11.0, 'swish', .4), (4, 15.0, 'pop', .45), (5, 19.0, 'swish', .4), (5, 22.0, 'pop', .45), (5, 24.4, 'pop', .5),
        (6, 28.0, 'dream', .5), (6, 30.0, 'ching', .5), (7, 36.12, 'swish', .3), (7, 45.0, 'kaching', .7),
        (8, 45.60, 'whoosh', .5), (8, 47.75, 'scratch', .8), (8, 49.50, 'pop', .4),
        (9, 52.30, 'whoosh', .45), (9, 54.00, 'boing', .6)]
# (png, segment, src start, segment/src end)  -> shown between
STICKERS = [('hook', 0, 47.20, (0, 50.80)), ('rewind', 1, None, None),
            ('list1', 3, 3.0, (3, 6.0)), ('list2', 3, 6.0, (3, 9.4)), ('list3', 3, 9.4, (4, 15.0)),
            ('list4', 4, 15.0, (5, 22.0)), ('list5', 5, 22.0, (5, 24.4)), ('list6', 5, 24.4, (5, 28.0)),
            ('think', 6, 28.0, (6, 31.0))]

frames = lambda s: int(round(s * FPS))
tl, t = [], 0.0
for s in SEGS:
    sp = s.get('speed', 1.0); n = frames((s['b'] - s['a']) / sp)
    tl.append(dict(s, start=t, n=n, dur=n / FPS, sp=sp)); t += n / FPS
TOTAL = t
def new_t(i, src):
    s = tl[i]
    if s.get('rev'): return s['start'] + (s['b'] - src) / s['sp']
    return s['start'] + (src - s['a']) / s['sp']

# ---- video ----
parts = []
for i, s in enumerate(tl):
    z = f"({s['z0']}+({s['z1']}-{s['z0']})*t/{s['dur']:.4f})"
    for p in s.get('punch', []):
        tp = (p - s['a']) / s['sp']
        z += f"*(1+0.10*max(0,1-max(0,t-{tp:.3f})/0.25)*gte(t,{tp:.3f}))"
    cx, cy = s.get('cx', .5), s.get('cy', .5)
    pre = 'reverse,' if s.get('rev') else ''
    look = ',hue=s=0.25,eq=contrast=1.15:brightness=0.03,noise=alls=18:allf=t' if s.get('grey') else ',eq=saturation=1.06:contrast=1.03'
    vf = (f"{pre}setpts=(PTS-STARTPTS)/{s['sp']},fps={FPS},"
          f"scale=w='2*trunc(1080*{z}/2)':h=-2:eval=frame:flags=lanczos,"
          f"crop=1080:1920:x='min(max(iw*{cx}-540,0),iw-1080)':y='min(max(ih*{cy}-960,0),ih-1920)'{look},setsar=1")
    o = os.path.join(WK, f'seg{i:02d}.mp4'); parts.append(o)
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{s['a']}", '-t', f"{(s['b']-s['a'])+0.1}", '-i', SRC,
         '-vf', vf, '-frames:v', str(s['n']), '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', o])
with open(os.path.join(WK, 'list.txt'), 'w') as f:
    f.writelines(f"file '{p}'\n" for p in parts)
base0 = os.path.join(WK, 'base0.mp4')
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(WK, 'list.txt'), '-c', 'copy', base0])

inputs, chain, last = ['-i', base0], '', '0:v'
for k, (png, si, src0, end) in enumerate(STICKERS):
    t0 = tl[si]['start'] if src0 is None else new_t(si, src0)
    t1 = (tl[si]['start'] + tl[si]['dur'] if end is None else new_t(*end)) - 0.02
    inputs += ['-loop', '1', '-t', f'{TOTAL:.3f}', '-i', os.path.join(STK, png + '.png')]
    chain += (f"[{k+1}:v]format=rgba,fade=t=in:st={t0:.3f}:d=0.15:alpha=1[s{k}];"
              f"[{last}][s{k}]overlay=0:0:enable='between(t,{t0:.3f},{t1:.3f})'[v{k}];")
    last = f'v{k}'
base = os.path.join(WK, 'base.mp4')
run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', chain.rstrip(';'), '-map', f'[{last}]',
     '-t', f'{TOTAL:.3f}', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', base])

# ---- original audio per segment (atempo keeps pitch) ----
N = int(TOTAL * SR) + 2 * SR
dlg = np.zeros(N, np.float32)
for i, s in enumerate(tl):
    if s.get('mute'): continue
    w = os.path.join(WK, f'a{i:02d}.wav')
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{s['a']}", '-t', f"{s['b']-s['a']+0.09*s['sp']}", '-i', SRC, '-vn', '-ac', '1',
         '-ar', str(SR), '-af', f"atempo={s['sp']}", w])
    _, x = wf.read(w); x = x.astype(np.float32) / 32768
    n = int(s['dur'] * SR); tail = int(.06 * SR); x = x[:n + tail].copy()
    f = int(.010 * SR); x[:f] *= np.linspace(0, 1, f); x[-tail:] *= np.linspace(1, 0, min(tail, len(x))) ** 2
    j = int(s['start'] * SR); dlg[j:j + len(x)] += x

# ---- SFX synth ----
rng = np.random.RandomState(7)
tt = lambda d: np.arange(int(d * SR)) / SR
def env(x, a=.004):
    k = max(1, int(a * SR)); x[:k] *= np.linspace(0, 1, k); return x
def bp_noise(d, lo, hi):
    n = int(d * SR); X = np.fft.rfft(rng.randn(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-9)
def sweep(f0, f1, d, c=1.0):
    t = tt(d); return np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * (t / d) ** c) / SR)
X = {}
t = tt(.55); X['boing'] = env(np.sin(2 * np.pi * np.cumsum(150 + 140 * np.exp(-t * 5) * np.sin(2 * np.pi * 11 * t)) / SR) * np.exp(-t * 5))
t = tt(.16); X['pop'] = env(sweep(420, 1100, .16, .5) * np.exp(-t * 22))
t = tt(.45); X['whoosh'] = bp_noise(.45, 500, 5000) * np.sin(np.pi * t / .45) ** 2
t = tt(.25); X['swish'] = bp_noise(.25, 1500, 8000) * np.sin(np.pi * t / .25) ** 2
t = tt(.35); X['scratch'] = env(bp_noise(.35, 300, 4000) * np.sin(2 * np.pi * np.cumsum(30 + 40 * t) / SR) * np.exp(-t * 5))
t = tt(.5); X['rewind'] = env(sweep(2200, 300, .5, .7) * .5 + bp_noise(.5, 800, 6000) * .5 * np.sin(2 * np.pi * 24 * t))
t = tt(.6)
X['ching'] = env((np.sin(2 * np.pi * 1975 * t) + .7 * np.sin(2 * np.pi * 2637 * t) * (t > .07)) * np.exp(-t * 7))
kc = np.zeros(int(.9 * SR)); d = bp_noise(.12, 1500, 7000) * np.exp(-tt(.12) * 30); kc[:len(d)] += d * .8
d = env(bp_noise(.08, 2500, 9000) * np.exp(-tt(.08) * 40)); i = int(.09 * SR); kc[i:i + len(d)] += d * .6
c = X['ching'] * 1.0; i = int(.16 * SR); kc[i:i + len(c)] += c[:len(kc) - i]
X['kaching'] = kc
t = tt(1.0); X['dream'] = env(sum(np.sin(2 * np.pi * f * t) * np.exp(-((t - k * .12) ** 2) / .01) for k, f in enumerate([1047, 1319, 1568, 2093, 1568, 1319])) * np.minimum(1, (1 - t) * 4))
ta = np.zeros(int(1.6 * SR))
for j, m in enumerate([72, 76, 79, 84]):
    f = 440 * 2 ** ((m - 69) / 12); t = tt(1.4)
    d = env((np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5)) * np.exp(-t * 2.4)); i = int(j * .08 * SR); ta[i:i + len(d)] += d[:len(ta) - i]
X['tada'] = ta
for k in X: X[k] = (X[k] / (np.abs(X[k]).max() + 1e-9)).astype(np.float32)
sfx = np.zeros(N, np.float32)
def place(sig, at, g):
    i = max(0, int(at * SR)); j = min(N, i + len(sig)); sfx[i:j] += sig[:j - i] * g
for si, st, name, g in CUES: place(X[name], new_t(si, st), g * .5)
place(X['tada'], TOTAL - 1.2, .3)

mix = (dlg + sfx)[:int(TOTAL * SR)]
mw = os.path.join(WK, 'mix_raw.wav'); wf.write(mw, SR, np.clip(mix, -1, 1).astype(np.float32))
out = os.path.join(OUT, 'staff_skit3.mp4')
r = subprocess.run(['ffmpeg', '-hide_banner', '-i', mw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json', '-f', 'null', '-'],
                   capture_output=True, text=True).stderr
m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
ln = f"volume={-14.0 - float(m['input_i']) + 2.0:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=false"
run(['ffmpeg', '-v', 'error', '-y', '-i', base, '-i', mw, '-map', '0:v', '-map', '1:a',
     '-af', ln + ',aresample=48000', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
     '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
     '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out])
json.dump(dict(total=TOTAL, segs=[dict(a=s['a'], b=s['b'], start=round(s['start'], 3), dur=round(s['dur'], 3)) for s in tl]),
          open(os.path.join(HERE, 'timeline.json'), 'w'), indent=1)
print('done', out, round(TOTAL, 2), 's')
