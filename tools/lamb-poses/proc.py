# Higgsfield lamb pose (transparent bg, transparent face oval) -> art, wool mask, face box
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, outdir, name = sys.argv[1], sys.argv[2], sys.argv[3]
S = 640
im = Image.open(src).convert('RGBA').resize((S, S), Image.LANCZOS)
rgba = np.asarray(im).astype(np.float32)
al = rgba[..., 3] / 255
a = rgba[..., :3] * al[..., None] + 255 * (1 - al[..., None])
mx, mn = a.max(-1), a.min(-1)

if al.min() > 0.99:
    # no transparency: cut out the white background and the white face ourselves
    dark2 = nd.binary_dilation(mn < 190, iterations=2)
    lit = (mn > 215) & ~dark2
    ll, ln = nd.label(lit)
    edge = set(np.unique(np.concatenate([ll[0], ll[-1], ll[:, 0], ll[:, -1]]))) - {0}
    bgm = np.isin(ll, list(edge))
    oy_all = np.nonzero(~bgm)[0]
    best = None
    for i in range(1, ln + 1):
        if i in edge: continue
        m = ll == i
        ar = m.sum()
        if ar < S * S * 0.02: continue
        yy, xx = np.nonzero(m)
        rel = (yy.mean() - oy_all.min()) / (oy_all.max() - oy_all.min())
        if rel > 0.6: continue
        fill = ar / ((np.ptp(xx) + 1) * (np.ptp(yy) + 1))
        sc = -abs(fill - 0.785) - abs((np.ptp(xx) + 1) / (np.ptp(yy) + 1) - 1.2) * 0.1
        if best is None or sc > best[0]: best = (sc, i)
    cut = bgm | (ll == best[1])
    grow = nd.binary_dilation(cut, iterations=3) & ~cut
    al = np.ones_like(mn)
    al[cut] = 0
    # the thin light rim between a cut-out and its outline: fade it by how light it is
    al[grow] = np.clip((240 - mn[grow]) / 140, 0, 1)
    rgba[..., 3] = al * 255
    a = rgba[..., :3]

# holes: transparent areas not touching the border; the face is the biggest one
clear = al < 0.5
lab, n = nd.label(clear)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
holes = [(int((lab == i).sum()), i) for i in range(1, n + 1) if i not in border]
holes.sort(reverse=True)
if not holes or holes[0][0] < S * S * 0.02:
    # no transparent face: fall back to the most oval light region in the top 60%
    raise SystemExit(f'{name}: no face hole found')
face = lab == holes[0][1]
ys, xs = np.nonzero(face)
x0, y0, x1, y1 = xs.min(), ys.min(), xs.max(), ys.max()

# wool: light, low-saturation, opaque, in big connected patches
dark = nd.binary_dilation(mn < 170, iterations=1)
light = (mn > 200) & (mx - mn < 34) & (al > 0.5) & ~dark
wl, wn = nd.label(light)
sizes = nd.sum(np.ones_like(wl), wl, range(wn + 1))
wool = light & (sizes[wl] > S * S * 0.002)
if len(sys.argv) > 4 and sys.argv[4] == 'hat':
    # a hat's white brim and pompom sit above the face: keep them white
    hl, hn = nd.label(wool)
    for i in range(1, hn + 1):
        yy = np.nonzero(hl == i)[0]

        if yy.max() < y0 + 8:
            wool[hl == i] = False
wool = nd.binary_dilation(wool, iterations=1) & (al > 0.3) & ~(mn < 120)

# crop to the opaque box
oy, ox = np.nonzero(al > 0.05)
cx0, cy0, cx1, cy1 = ox.min(), oy.min(), ox.max() + 1, oy.max() + 1
out = rgba.copy()
out[face, 3] = 0
art = Image.fromarray(out.astype(np.uint8)).crop((cx0, cy0, cx1, cy1))
wm8 = (wool * 255).astype(np.uint8)
woolm = Image.fromarray(np.dstack([wm8, wm8, wm8, wm8])).crop((cx0, cy0, cx1, cy1))  # white where wool, clear elsewhere
art.save(f'{outdir}/{name}.webp', quality=90, method=6)
woolm.save(f'{outdir}/{name}-wool.png', optimize=True)
W, H = cx1 - cx0, cy1 - cy0
fx = dict(x=(x0 - cx0) / W, y=(y0 - cy0) / H, w=(x1 - x0 + 1) / W, h=(y1 - y0 + 1) / H)
print(json.dumps({'id': name, 'w': int(W), 'h': int(H), 'face': {k: round(float(v), 4) for k, v in fx.items()}}))
pv = np.asarray(art).astype(np.float32).copy()
bgc = np.array([40, 70, 110], np.float32)
A = pv[..., 3:] / 255
rgb = pv[..., :3] * A + bgc * (1 - A)
wm = np.asarray(woolm)[..., 3] > 0
rgb[wm] = rgb[wm] * np.array([1.0, 0.75, 0.8])   # pink tint where wool is
Image.fromarray(rgb.astype(np.uint8)).save(f'{outdir}/{name}-preview.png')
