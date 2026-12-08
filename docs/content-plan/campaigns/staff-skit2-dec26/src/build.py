"""Staff skit #2 (8 ธ.ค. 2569): matcha-sifting lesson -> trainee pinned to the counter.
Hook = flash-forward of the payoff + rewind, zooms, B-roll insert, 4x fast-forward, SFX, music bed.
usage: python3 build.py <source.mov> <workdir>   -> ../out/staff_skit2.mp4
"""
import sys, os, json, subprocess, numpy as np, scipy.io.wavfile as wf

SRC, WK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'out'); STK = os.path.join(HERE, '..', 'stickers')
os.makedirs(WK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
FPS, SR = 30, 48000
run = lambda c: subprocess.run(c, check=True)

# a,b = source seconds; speed; rev = play backwards; mute = drop original audio
# z0->z1 slow zoom; cx,cy zoom centre; punch = source times of a 1.14->1.0 punch-in; grey = rewind look
SEGS = [
    dict(a=23.00, b=24.35, z0=1.00, z1=1.08, cx=.42, cy=.45, punch=[23.02]),           # 0 HOOK: head pinned
    dict(a=23.00, b=24.35, speed=3.0, rev=True, mute=True, z0=1.08, z1=1.0, cx=.42, cy=.45, grey=True), # 1 rewind
    dict(a=1.60, b=4.20, speed=1.6, mute=True, z0=1.90, z1=2.10, cx=.40, cy=.95),       # 2 B-roll: senior sifts (zoom on bowl)
    dict(a=4.15, b=5.35, z0=1.00, z1=1.06, punch=[4.15]),                               # 3 trainee arrives
    dict(a=6.25, b=8.02, z0=1.05, z1=1.10, punch=[6.25]),                               # 4 talk
    dict(a=8.50, b=10.15, z0=1.10, z1=1.15, punch=[8.50]),                              # 5 talk
    dict(a=10.15, b=12.28, speed=1.5, mute=True, z0=1.20, z1=1.40, cx=.45, cy=.70),     # 6 trainee tries (zoom in)
    dict(a=12.35, b=14.20, z0=1.00, z1=1.10, punch=[12.40]),                            # 7 B-roll close-up sifting
    dict(a=14.20, b=22.20, speed=4.0, mute=True, z0=1.00, z1=1.12),                     # 8 fast-forward x4 (8 s of sifting)
    dict(a=22.20, b=22.95, z0=1.12, z1=1.15),                                           # 9 beat before payoff
    dict(a=22.97, b=27.90, z0=1.05, z1=1.14, cx=.45, cy=.45, punch=[23.02, 25.46]),     # 10 PAYOFF
    dict(a=28.60, b=30.00, z0=1.00, z1=0.94 + .06, punch=[29.40]),                      # 11 head pops up -> zoom out
]
# zoom-out moments: start segment zoomed in and pull back (z0>z1)
SEGS[11].update(z0=1.25, z1=1.00)
SEGS[3].update(z0=1.25, z1=1.00)   # zoom-out reveal when the trainee walks in

CUES = [(0, 23.02, 'thud', .9), (0, 23.02, 'whoosh', .5), (0, 24.20, 'scratch', .6), (1, 24.35, 'rewind', .7),
        (2, 1.60, 'pop', .5), (2, 2.4, 'sift', .45), (2, 3.4, 'sift', .45),
        (3, 4.15, 'whoosh', .5), (4, 6.25, 'pop', .35), (5, 8.50, 'pop', .35),
        (6, 10.15, 'whoosh', .45), (6, 11.2, 'sift', .45), (7, 12.40, 'swish', .5), (7, 13.0, 'sift', .5),
        (8, 14.20, 'ff', .45), (9, 22.20, 'slide', .5), (10, 23.02, 'thud', .9), (10, 23.02, 'boing', .35),
        (10, 25.46, 'pop', .4), (11, 29.40, 'boing', .55)]
STICKERS = [('rewind', 1, None, .45), ('lesson', 2, .5, .9), ('ff', 8, None, None)]  # (png, seg, start offset, extra hold after seg)

TM = ("zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=130,format=gbrpf32le,"
      "zscale=p=bt709,tonemap=hable:desat=2,zscale=t=bt709:m=bt709:r=tv,format=yuv420p")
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

# ---- video segments ----
parts = []
for i, s in enumerate(tl):
    z = f"({s['z0']}+({s['z1']}-{s['z0']})*t/{s['dur']:.4f})"
    for p in s.get('punch', []):
        tp = (p - s['a']) / s['sp']
        z += f"*(1+0.14*max(0,1-max(0,t-{tp:.3f})/0.27)*gte(t,{tp:.3f}))"
    cx, cy = s.get('cx', .5), s.get('cy', .5)
    pre = 'reverse,' if s.get('rev') else ''
    look = ',hue=s=0.25,eq=contrast=1.15:brightness=0.03,noise=alls=18:allf=t' if s.get('grey') else ',eq=saturation=1.04'
    vf = (f"{pre}setpts=(PTS-STARTPTS)/{s['sp']},fps={FPS},{TM},"
          f"scale=w='2*trunc(1080*{z}/2)':h=-2:eval=frame:flags=bicubic,"
          f"crop=1080:1920:x='min(max(iw*{cx}-540,0),iw-1080)':y='min(max(ih*{cy}-960,0),ih-1920)'{look},setsar=1")
    o = os.path.join(WK, f'seg{i:02d}.mp4'); parts.append(o)
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{s['a']}", '-t', f"{(s['b']-s['a'])+0.1}", '-i', SRC,
         '-vf', vf, '-frames:v', str(s['n']), '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', o])
with open(os.path.join(WK, 'list.txt'), 'w') as f:
    f.writelines(f"file '{p}'\n" for p in parts)
base0 = os.path.join(WK, 'base0.mp4')
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(WK, 'list.txt'), '-c', 'copy', base0])

# ---- sticker overlays (pop-in scale) ----
inputs, chain, last = ['-i', base0], '', '0:v'
for k, (png, si, off, hold) in enumerate(STICKERS):
    s = tl[si]; t0 = s['start'] + (off or 0); t1 = s['start'] + s['dur'] + (hold or 0) - 0.03
    inputs += ['-loop', '1', '-t', f'{TOTAL:.3f}', '-i', os.path.join(STK, png + '.png')]
    sc = f"if(lt(t-{t0:.3f},0.18),0.6+0.4*(t-{t0:.3f})/0.18+0.12*sin(PI*(t-{t0:.3f})/0.18),1)"
    chain += (f"[{k+1}:v]format=rgba,scale=w='trunc(1080*{sc}/2)*2':h=-2:eval=frame,"
              f"pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black@0[s{k}];"
              f"[{last}][s{k}]overlay=0:0:enable='between(t,{t0:.3f},{t1:.3f})'[v{k}];")
    last = f'v{k}'
base = os.path.join(WK, 'base.mp4')
run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', chain.rstrip(';'), '-map', f'[{last}]',
     '-t', f'{TOTAL:.3f}', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', base])

# ---- dialogue ----
dw = os.path.join(WK, 'dlg.wav')
run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-vn', '-ac', '1', '-ar', str(SR), '-af',
     'highpass=f=80,afftdn=nf=-45:nr=6,equalizer=f=3500:t=q:w=1.2:g=2,'
     'acompressor=threshold=-22dB:ratio=3:attack=6:release=90:makeup=2,loudnorm=I=-16:TP=-2:LRA=8', dw])
_, src = wf.read(dw); src = src.astype(np.float32) / 32768
N = int(TOTAL * SR) + 2 * SR
dlg = np.zeros(N, np.float32)
for s in tl:
    if s.get('mute'): continue
    a = int(s['a'] * SR); n = int(s['dur'] * SR); tail = int(.09 * SR); x = src[a:a + n + tail].copy()
    f = int(.012 * SR); x[:f] *= np.linspace(0, 1, f); x[-tail:] *= np.linspace(1, 0, tail) ** 2
    i = int(s['start'] * SR); dlg[i:i + len(x)] += x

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
t = tt(.75); X['slide'] = env(np.sin(2 * np.pi * np.cumsum(500 + 1000 * (t / .75) ** .8 + 18 * np.sin(2 * np.pi * 7 * t)) / SR) * .8)  # rising = suspense
t = tt(.45); X['thud'] = env(np.sin(2 * np.pi * np.cumsum(95 * np.exp(-t * 4) + 45) / SR) * np.exp(-t * 9) + bp_noise(.45, 60, 900) * np.exp(-t * 28) * .5)
t = tt(.35); X['scratch'] = env(bp_noise(.35, 300, 4000) * np.sin(2 * np.pi * np.cumsum(30 + 40 * t) / SR) * np.exp(-t * 5))
t = tt(.5); X['rewind'] = env(sweep(2200, 300, .5, .7) * .5 + bp_noise(.5, 800, 6000) * .5 * np.sin(2 * np.pi * 24 * t))  # tape rewind
sf = np.zeros(int(.6 * SR))  # sifting: tapping strainer = soft fast ticks
for j in range(10):
    k = int(j * .055 * SR); d = bp_noise(.03, 2000, 7000) * np.exp(-tt(.03) * 120); sf[k:k + len(d)] += d * (1 - j / 14)
X['sift'] = sf
t = tt(2.0); X['ff'] = env((bp_noise(2.0, 3000, 9000) * .25 + np.sign(np.sin(2 * np.pi * 16 * t)) * bp_noise(2.0, 900, 2500) * .35) * np.minimum(1, (2 - t) * 4))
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
place(X['tada'], TOTAL - 1.0, .3)

# ---- music: bouncy pluck bed; silent during hook, starts after rewind, scratch-stop at payoff, back for the ending ----
BPM = 116; B = 60 / BPM; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pluck(f, d=.35, br=4.0):
    t = tt(d); return env((np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 12)) * np.exp(-t * br), .003)
def bed(dur, seed, bright):
    L = int((dur + 2) * SR); m = np.zeros(L, np.float32); r = np.random.RandomState(seed)
    prog = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [60, 64, 69]), (41, [60, 65, 69])]; PEN = [72, 74, 76, 79, 81]
    beat = 0
    while beat * B < dur:
        root, ch = prog[(beat // 4) % 4]; t0 = beat * B
        def put(sig, at, g):
            i = int(at * SR); j = min(L, i + len(sig)); m[i:j] += sig[:j - i] * g
        put(pluck(hz(root), .45, 6), t0, .55)
        if beat % 2: put(pluck(hz(root + 7), .3, 8), t0 + B / 2, .3)
        for c in ch: put(pluck(hz(c), .25, 10), t0 + B / 2, .16)
        if r.rand() < bright: put(pluck(hz(PEN[r.randint(5)]), .5, 5), t0 + (B / 2 if r.rand() < .4 else 0), .14)
        sh = bp_noise(.05, 5000, 11000) * np.exp(-tt(.05) * 60); put(sh, t0, .05); put(sh, t0 + B / 2, .035)
        beat += 1
    return m[:int(dur * SR)]
mus = np.zeros(N, np.float32)
mA0 = tl[2]['start']; mA1 = tl[10]['start']
A = bed(mA1 - mA0, 1, .4); A[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); mus[int(mA0 * SR):int(mA0 * SR) + len(A)] += A
mB0 = new_t(10, 25.46)
Bm = bed(TOTAL - mB0 + .2, 2, .6); f = int(.6 * SR); Bm[-f:] *= np.linspace(1, 0, f)
i = int(mB0 * SR); mus[i:i + len(Bm)] += Bm[:N - i]
mus /= np.abs(mus).max() + 1e-9
e = np.abs(dlg); w = int(.12 * SR); e = np.convolve(e, np.ones(w) / w, 'same')
duck = 1 - .5 * np.clip(e / .05, 0, 1); k = int(.15 * SR); duck = np.convolve(duck, np.ones(k) / k, 'same')
mix = (dlg + mus * .16 * duck + sfx)[:int(TOTAL * SR)]
mw = os.path.join(WK, 'mix_raw.wav'); wf.write(mw, SR, np.clip(mix, -1, 1).astype(np.float32))
for nm, x in (('dlg', dlg), ('mus', mus), ('sfx', sfx)):
    wf.write(os.path.join(WK, f'{nm}.stem.wav'), SR, np.clip(x[:int(TOTAL * SR)], -1, 1).astype(np.float32))

out = os.path.join(OUT, 'staff_skit2.mp4')
run(['ffmpeg', '-v', 'error', '-y', '-i', base, '-i', mw, '-map', '0:v', '-map', '1:a',
     '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
     '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
     '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out])
json.dump(dict(total=TOTAL, segs=[dict(a=s['a'], b=s['b'], start=round(s['start'], 3), dur=round(s['dur'], 3)) for s in tl]),
          open(os.path.join(HERE, 'timeline.json'), 'w'), indent=1)
print('done', out, round(TOTAL, 2), 's')
