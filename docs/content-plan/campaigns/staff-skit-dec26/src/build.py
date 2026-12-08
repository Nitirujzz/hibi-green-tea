"""Staff skit (8 ธ.ค. 2569): tighten cuts + zooms + SFX + playful music bed.
usage: python3 build.py <source.mov> <workdir>   -> ../out/staff_skit_fun.mp4
Source: iPhone 1080x1920 60fps HEVC HLG (HDR) -> tonemapped to SDR bt709, 30fps.
"""
import sys, os, json, subprocess, numpy as np, scipy.io.wavfile as wf

SRC, WK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'out')
os.makedirs(WK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
FPS, SR = 30, 48000
run = lambda c: subprocess.run(c, check=True)

# ---- edit decision list (times in source seconds) ----
# z0->z1 = slow push over the segment; cx,cy = zoom centre (fraction of frame);
# punch = list of source times for a 1.14->1.0 punch-in (8 frames); mute = drop dialogue
SEGS = [
    dict(a=0.25, b=2.32, z0=1.00, z1=1.05, punch=[0.85]),                 # peeks in the door
    dict(a=3.00, b=4.60, z0=1.04, z1=1.10, punch=[3.00]),                 # guy at the computer
    dict(a=5.45, b=6.72, z0=1.75, z1=1.85, cx=.31, cy=.53, punch=[5.45]), # far office: zoom on him
    dict(a=7.00, b=8.72, z0=1.90, z1=2.00, cx=.32, cy=.52, punch=[7.00]),
    dict(a=8.95, b=11.75, z0=1.00, z1=1.06),                              # boxes / tissue girl
    dict(a=12.10, b=13.97, z0=1.06, z1=1.10, punch=[12.10]),
    dict(a=14.45, b=18.36, z0=1.00, z1=1.06),                             # kitchen, shoulder tap
    dict(a=19.25, b=23.00, z0=1.00, z1=1.06, punch=[19.40]),              # stairs
    dict(a=23.35, b=25.20, z0=1.00, z1=1.00, speed=2.2, mute=True),       # whip to the shop floor
    dict(a=25.25, b=26.60, z0=1.00, z1=1.04, punch=[25.27], npl=160, grade=',eq=contrast=0.92:gamma=0.95:saturation=0.98'),              # collapsed + cup up
    dict(a=27.85, b=31.86, z0=1.00, z1=1.05, punch=[28.00], npl=160, grade=',eq=contrast=0.92:gamma=0.95:saturation=0.98'),  # shop floor was overexposed              # cup to camera, talks
]
# SFX cues in source time -> (segment index, source t, name, gain)
CUES = [(0, 0.82, 'boing', .55), (1, 3.00, 'whoosh', .5), (2, 5.45, 'whoosh', .45), (2, 5.50, 'pop', .5),
        (4, 8.95, 'whoosh', .45), (4, 10.15, 'swish', .45), (6, 14.45, 'whoosh', .45), (6, 14.95, 'tap', .7),
        (7, 19.25, 'whoosh', .45), (7, 19.40, 'boing', .5), (8, 23.35, 'whoosh', .6), (8, 23.55, 'slide', .5),
        (9, 25.25, 'scratch', .55), (9, 25.29, 'thud', .9), (9, 25.85, 'sparkle', .5),
        (10, 28.00, 'pop', .6), (10, 28.00, 'sparkle', .4)]

TM = ("zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl={npl},format=gbrpf32le,"
      "zscale=p=bt709,tonemap=hable:desat=2,zscale=t=bt709:m=bt709:r=tv,format=yuv420p")

def frames(s): return int(round(s * FPS))

# ---- new timeline ----
tl, t = [], 0.0
for s in SEGS:
    sp = s.get('speed', 1.0); n = frames((s['b'] - s['a']) / sp)
    tl.append(dict(s, start=t, n=n, dur=n / FPS, sp=sp)); t += n / FPS
TOTAL = t
def new_t(i, src):  # source time inside segment i -> output time
    s = tl[i]; return s['start'] + (src - s['a']) / s['sp']

# ---- video ----
parts = []
for i, s in enumerate(tl):
    z = f"({s['z0']}+({s['z1']}-{s['z0']})*t/{s['dur']:.4f})"
    for p in s.get('punch', []):
        tp = (p - s['a']) / s['sp']
        z += f"*(1+0.14*max(0,1-max(0,t-{tp:.3f})/0.27)*gte(t,{tp:.3f}))"
    cx, cy = s.get('cx', .5), s.get('cy', .5)
    vf = (f"setpts=(PTS-STARTPTS)/{s['sp']},fps={FPS},{TM.format(npl=s.get('npl', 100))}{s.get('grade', '')},"
          f"scale=w='2*trunc(1080*{z}/2)':h=-2:eval=frame:flags=bicubic,"
          f"crop=1080:1920:x='min(max(iw*{cx}-540,0),iw-1080)':y='min(max(ih*{cy}-960,0),ih-1920)',"
          f"eq=saturation=1.04,setsar=1")
    o = os.path.join(WK, f'seg{i:02d}.mp4'); parts.append(o)
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{s['a']}", '-t', f"{(s['b']-s['a'])+0.2}", '-i', SRC,
         '-vf', vf, '-frames:v', str(s['n']), '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
         '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', o])
with open(os.path.join(WK, 'list.txt'), 'w') as f:
    f.writelines(f"file '{p}'\n" for p in parts)
base = os.path.join(WK, 'base.mp4')
run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(WK, 'list.txt'), '-c', 'copy', base])

# ---- dialogue: clean, cut, crossfade-free short fades ----
dw = os.path.join(WK, 'dlg.wav')
run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-vn', '-ac', '1', '-ar', str(SR), '-af',
     'highpass=f=80,afftdn=nf=-45:nr=6,equalizer=f=3500:t=q:w=1.2:g=2,'
     'acompressor=threshold=-22dB:ratio=3:attack=6:release=90:makeup=2,loudnorm=I=-16:TP=-2:LRA=8', dw])
_, src = wf.read(dw); src = src.astype(np.float32) / 32768
N = int(TOTAL * SR) + SR
dlg = np.zeros(N, np.float32)
for s in tl:
    if s.get('mute'): continue
    a = int(s['a'] * SR); n = int(s['dur'] * SR); tail = int(.09 * SR); x = src[a:a + n + tail].copy()
    f = int(.012 * SR); x[:f] *= np.linspace(0, 1, f); x[-tail:] *= np.linspace(1, 0, tail) ** 2  # short J-cut tail so word endings aren't clipped
    i = int(s['start'] * SR); dlg[i:i + len(x)] += x

# ---- SFX synth ----
rng = np.random.RandomState(7)
tt = lambda d: np.arange(int(d * SR)) / SR
def env(x, a=.004):
    n = len(x); k = max(1, int(a * SR)); x[:k] *= np.linspace(0, 1, k); return x
def bp_noise(d, lo, hi):
    n = int(d * SR); X = np.fft.rfft(rng.randn(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-9)
def sweep(f0, f1, d, curve=1.0):
    t = tt(d); f = f0 + (f1 - f0) * (t / d) ** curve; return np.sin(2 * np.pi * np.cumsum(f) / SR)
SFX = {}
t = tt(.55); SFX['boing'] = env(np.sin(2 * np.pi * np.cumsum(150 + 140 * np.exp(-t * 5) * np.sin(2 * np.pi * 11 * t)) / SR) * np.exp(-t * 5))
t = tt(.16); SFX['pop'] = env(sweep(420, 1100, .16, .5) * np.exp(-t * 22))
t = tt(.45); SFX['whoosh'] = bp_noise(.45, 500, 5000) * np.sin(np.pi * t / .45) ** 2
t = tt(.25); SFX['swish'] = bp_noise(.25, 1500, 8000) * np.sin(np.pi * t / .25) ** 2
def knock():
    t = tt(.09); return env((np.sin(2 * np.pi * 820 * t) * .7 + bp_noise(.09, 1500, 5000) * .3) * np.exp(-t * 55))
k = knock(); SFX['tap'] = np.concatenate([k, np.zeros(int(.04 * SR)), k * .85])
t = tt(.75); SFX['slide'] = env(np.sin(2 * np.pi * np.cumsum(1500 - 1150 * (t / .75) ** .8 + 18 * np.sin(2 * np.pi * 7 * t)) / SR) * (0.6 + 0.4 * (1 - t / .75)))
t = tt(.45); SFX['thud'] = env(np.sin(2 * np.pi * np.cumsum(95 * np.exp(-t * 4) + 45) / SR) * np.exp(-t * 9) + bp_noise(.45, 60, 900) * np.exp(-t * 28) * .5)
t = tt(.35); sc = bp_noise(.35, 300, 4000) * np.sin(2 * np.pi * np.cumsum(30 + 40 * t) / SR) ; SFX['scratch'] = env(sc * np.exp(-t * 5))
sp = np.zeros(int(1.0 * SR))
for j in range(9):
    f = rng.uniform(2600, 5200); d = .35; t = tt(d); i = int(j * .07 * SR)
    sp[i:i + len(t)] += np.sin(2 * np.pi * f * t) * np.exp(-t * 14) * (1 - j / 12)
SFX['sparkle'] = env(sp)
def ding(f, d=1.4):
    t = tt(d); return env((np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5)) * np.exp(-t * 2.4))
ta = np.zeros(int(1.6 * SR))
for j, m in enumerate([72, 76, 79, 84]):
    d = ding(440 * 2 ** ((m - 69) / 12)); i = int(j * .08 * SR); ta[i:i + len(d)] += d[:len(ta) - i]
SFX['tada'] = ta
for k in SFX: SFX[k] = (SFX[k] / (np.abs(SFX[k]).max() + 1e-9)).astype(np.float32)

sfx = np.zeros(N, np.float32)
def place(sig, at, g):
    i = int(at * SR); j = min(N, i + len(sig)); sfx[i:j] += sig[:j - i] * g
for si, st, name, g in CUES: place(SFX[name], new_t(si, st), g * .5)
place(SFX['tada'], TOTAL - 1.15, .32)

# ---- music: playful pluck bed (part A until the collapse, part B after the cup) ----
BPM = 116; B = 60 / BPM
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pluck(f, d=.35, bright=4.0):
    t = tt(d); return env((np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 12)) * np.exp(-t * bright), .003)
def bed(dur, seed, bright):
    L = int((dur + 2) * SR); m = np.zeros(L, np.float32); r = np.random.RandomState(seed)
    prog = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [60, 64, 69]), (41, [60, 65, 69])]
    PEN = [72, 74, 76, 79, 81]
    beat = 0
    while beat * B < dur:
        root, ch = prog[(beat // 4) % 4]; t0 = beat * B
        def put(sig, at, g):
            i = int(at * SR); j = min(L, i + len(sig)); m[i:j] += sig[:j - i] * g
        put(pluck(hz(root), .45, 6), t0, .55)                           # bouncy bass on every beat
        if beat % 2: put(pluck(hz(root + 7), .3, 8), t0 + B / 2, .3)
        for c in ch: put(pluck(hz(c), .25, 10), t0 + B / 2, .16)        # off-beat chord stabs
        if r.rand() < bright: put(pluck(hz(PEN[r.randint(5)]), .5, 5), t0 + (B / 2 if r.rand() < .4 else 0), .14)
        sh = bp_noise(.05, 5000, 11000) * np.exp(-tt(.05) * 60); put(sh, t0, .05); put(sh, t0 + B / 2, .035)
        beat += 1
    return m[:int(dur * SR)]
cutA = tl[9]['start']                     # record-scratch stop at the collapse reveal
startB = new_t(10, 28.00)                 # music returns when the cup comes to camera
mus = np.zeros(N, np.float32)
A = bed(cutA, 1, .35); A[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); mus[:len(A)] += A
Bm = bed(TOTAL - startB + .2, 2, .6); f = int(.6 * SR); Bm[-f:] *= np.linspace(1, 0, f)
i = int(startB * SR); mus[i:i + len(Bm)] += Bm[:N - i]
mus /= np.abs(mus).max() + 1e-9

# duck music under dialogue (~-6 dB), smooth envelope
e = np.abs(dlg); w = int(.12 * SR); e = np.convolve(e, np.ones(w) / w, 'same')
duck = 1 - .5 * np.clip(e / .05, 0, 1)
k = int(.15 * SR); duck = np.convolve(duck, np.ones(k) / k, 'same')
mix = dlg * 1.0 + mus * .16 * duck + sfx
mix = mix[:int(TOTAL * SR)]
mw = os.path.join(WK, 'mix_raw.wav'); wf.write(mw, SR, np.clip(mix, -1, 1).astype(np.float32))
for name, x in (('dlg', dlg), ('mus', mus), ('sfx', sfx)):
    wf.write(os.path.join(WK, f'{name}.stem.wav'), SR, np.clip(x[:int(TOTAL * SR)], -1, 1).astype(np.float32))

out = os.path.join(OUT, 'staff_skit_fun.mp4')
run(['ffmpeg', '-v', 'error', '-y', '-i', base, '-i', mw, '-map', '0:v', '-map', '1:a',
     '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
     '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
     '-movflags', '+faststart', '-shortest', out])
json.dump(dict(total=TOTAL, segs=[dict(a=s['a'], b=s['b'], start=round(s['start'], 3), dur=round(s['dur'], 3)) for s in tl]),
          open(os.path.join(HERE, 'timeline.json'), 'w'), indent=1)
print('done', out, round(TOTAL, 2), 's')
