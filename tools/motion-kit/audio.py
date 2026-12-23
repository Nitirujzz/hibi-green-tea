"""Original sound for the kit, synthesized here (no samples, no licence needed).
python3 audio.py  ->  out/5_sound/*.wav  +  out/demo_audio.wav       needs numpy, scipy"""
import numpy as np, os
from scipy.signal import butter, sosfilt
from scipy.io import wavfile
SR = 48000; here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(here + '/out/5_sound', exist_ok=True)
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
lp = lambda x, f: sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)
def pluck(f, d=2.2, bright=.5):  # koto-like string (Karplus-Strong)
    n = int(SR / f); buf = lp(rng.uniform(-1, 1, n), 1500 + 6000 * bright); buf -= buf.mean(); out = np.empty(int(d * SR))
    for i in range(0, len(out), n):
        k = min(n, len(out) - i); out[i:i + k] = buf[:k]; buf = .996 * (.5 * buf + .5 * np.roll(buf, 1))
    return out / (np.abs(out).max() + 1e-9) * np.minimum(1, (len(out) - np.arange(len(out))) / (.3 * SR))
def wood(f=620, d=.16): t = T(d); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.7 * t)) * np.exp(-t * 38)
def pop(f0=330, f1=720, d=.15): t = T(d); f = f0 + (f1 - f0) * (t / d) ** .6; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 20) * np.minimum(1, t * 400)
def pour(d=.9):  # rising resonant liquid plus tiny bubbles
    t = T(d); x = bp(rng.normal(size=len(t)), 300, 2600) * np.sin(np.pi * t / d) ** 1.2 * .5
    for _ in range(int(26 * d)):
        s = rng.uniform(.05, d - .12); b = pop(rng.uniform(350, 700) * (1 + s / d * .6), rng.uniform(800, 1500), .06) * rng.uniform(.1, .35); i = int(s * SR); x[i:i + len(b)] += b
    return x
def whisk(d=.95, hz=6.4): t = T(d); return bp(rng.normal(size=len(t)), 2200, 7500) * np.abs(np.sin(np.pi * hz * t)) ** 1.5 * np.sin(np.pi * t / d) * .6
def cloth(d=.7): t = T(d); return bp(rng.normal(size=len(t)), 180, 1500) * (t / .12) * np.exp(1 - t / .12) * .6
def mix(d, ev):
    o = np.zeros((int(d * SR) + SR * 3, 2))
    for at, x, g, *p in ev:
        p = p[0] if p else 0; i = max(0, int(at * SR)); o[i:i + len(x), 0] += x * g * (1 - max(0, p)); o[i:i + len(x), 1] += x * g * (1 + min(0, p))
    return o
def room(o, g=.18):
    for dl, a in ((.031, .6), (.047, .5), (.071, .4), (.113, .3), (.173, .2)):
        k = int(dl * SR); w = np.zeros_like(o); w[k:] = lp(o[:-k].T, 3500).T[:, ::-1]; o = o + w * a * g * 2
    return o
def save(name, d, o, peak=.7):
    o = room(o)[:int(d * SR)]; f = int(.08 * SR); o[-f:] *= np.linspace(1, 0, f)[:, None]
    wavfile.write(f'{here}/out/{name}.wav', SR, (o / np.abs(o).max() * peak * 32767).astype(np.int16))
N = dict(D3=146.8, G3=196, A3=220, B3=246.9, D4=293.7, E4=329.6, G4=392, A4=440, B4=493.9, D5=587.3, E5=659.3, G5=784)
logo = lambda at=0, k=1: [(at + .16 * k, wood(300), .7), (at + .5 * k, whisk(.85 * k), .55), (at + 1.42 * k, pop(), .5),
  (at + 1.85 * k, pluck(N['G4']), .5, -.3), (at + 1.98 * k, pluck(N['B4']), .5, .1), (at + 2.12 * k, pluck(N['D5']), .55, .3), (at + 1.85 * k, pluck(N['G3']), .4)]
CL = {
 '01_logo-sting': (3.6, logo()), '02_hook-title': (3.2, [(0, pour(.6), .5), (.28, pour(.6), .5), (.62, wood(700), .5)]),
 '03_menu-tag': (4, [(0, pour(.6), .45), (.3, pop(), .4), (.55, whisk(1), .4)]), '04_callout': (3, [(0, pop(500, 900), .5), (.45, pour(.5), .4)]),
 '05_tip-card': (5, [(0, pour(.7), .5), (.5, pop(260, 620, .2), .6), (.6, pluck(N['D5']), .3), (.74, pluck(N['G5']), .3)]),
 '06_location-noren': (4, [(.05, wood(420), .5), (.22, cloth(), .8), (.6, pluck(N['D4']), .35)]),
 '07_transition-pour': (1.2, [(0, pour(1.15), .8)]), '08_transition-noren': (1.5, [(0, cloth(), .8), (.42, pop(), .3), (.82, cloth(), .5)]),
 '09_end-card': (5, logo(0, .8) + [(1.55, pop(240, 560, .2), .4), (2.6, pluck(N['G5']), .3)]),
}
for k, (d, ev) in CL.items(): save('5_sound/' + k, d, mix(d, ev))
# demo: 80 bpm, warm major pentatonic, whisk brushes as the shaker
b, D = .75, 19.5; ev = []
bars = [('G3', 'D4 G4 B4 D5'), ('E4', 'E4 B4 E5 B4'), ('G3', 'G4 A4 D5 B4'), ('D3', 'D4 A4 D5 A4'), ('G3', 'D4 G4 B4 G4'), ('D3', 'A4 D5 E5 D5'), ('G3', 'G4 B4 D5 G5')]
def bass(f, d=2.6): t = T(d); return np.sin(2 * np.pi * f / 2 * t) * np.exp(-t * 1.1) * np.minimum(1, t * 60)
for i, (r, m) in enumerate(bars):
    at = i * 3
    if at >= 15: break
    ev += [(at, bass(N[r]), .5), (at + 1.5, bass(N[r], 1.8), .3), (at, pluck(N[r]), .32)]
    for j, n in enumerate(m.split()): ev.append((at + j * b + (b / 2 if j == 3 else 0), pluck(N[n], 2.4, .3), .34, (-.35, .2, .35, -.1)[j]))
    for j in range(4): ev += [(at + j * b, whisk(.16, 3), .10, .3), (at + j * b + b / 2, whisk(.22, 3), .17, -.3)]
    ev += [(at + b, wood(560), .10), (at + 3 * b, wood(560), .10)]
at = 15; ev += [(at, bass(N['G3'], 3.5), .55)]
for start, k, g in ((0, '02_hook-title', .5), (2.4, '07_transition-pour', .6), (3.2, '05_tip-card', .5), (6.78, '08_transition-noren', .7), (8, '03_menu-tag', .5), (8.4, '04_callout', .4), (11.4, '07_transition-pour', .6), (12.2, '06_location-noren', .6), (14.28, '08_transition-noren', .7), (14.85, '09_end-card', .8)):
    ev += [(start + e[0], e[1], e[2] * g, *e[3:]) for e in CL[k][1]]
save('demo_audio', D, mix(D, ev), .8)
