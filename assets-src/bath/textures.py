#!/usr/bin/env python3
# Small embedded textures for firewood, charred logs, embers and cladding stones -> assets-src/cache/bath-tex/. Bark: bark_brown_02, stone: rock_08 (Poly Haven, CC0, 1k).
# Log atlas (1024 square): bark = top half, 0.5 m along U x 0.25 m; split wood = rows 512-768, 0.5 x 0.125 m; four end grains = bottom row, 0.125 m each.
import numpy as np, pathlib
from PIL import Image, ImageFilter
R = pathlib.Path(__file__).resolve().parents[2]; C = R / 'assets-src/cache/texture'; O = R / 'assets-src/cache/bath-tex'; O.mkdir(exist_ok=True); rng = np.random.default_rng(7)
def noise(h, w, fy, fx, oct=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((h, w)); a = 1
    for o in range(oct):
        n = r.random((max(2, fy * 2**o), max(2, fx * 2**o))).astype('f4'); n = np.tile(n, (3, 3)); im = Image.fromarray(n).resize((w * 3, h * 3), Image.BICUBIC); out += a * np.asarray(im)[h:2 * h, w:2 * w]; a *= .5
    return (out - out.min()) / (out.max() - out.min())
def normal(h, s): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s; n = np.dstack([-gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return (n * .5 + .5) * 255
def save(a, f, **k): Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(O / f, **k)
b = Image.open(C / 'bark_brown_02/diffuse.jpg').convert('RGB'); bh = Image.open(C / 'bark_brown_02/displacement.jpg').convert('L')
def barkcrop(im): return im.crop((768, 0, 1024, 512)).rotate(90, expand=True).resize((1024, 512), Image.LANCZOS)  # 0.25 m round x 0.5 m along
bark = np.asarray(barkcrop(b)).astype(float); g = bark.mean(2, keepdims=True); bark = (g + (bark - g) * .35) * np.array([1.12, 1.0, .88]) * 1.05
col = np.zeros((1024, 1024, 3)); H = np.zeros((1024, 1024)); col[:512] = bark; H[:512] = np.asarray(barkcrop(bh)) / 255.
f1 = noise(256, 1024, 40, 3, 4, 1); f2 = noise(256, 1024, 6, 2, 3, 2); f3 = noise(256, 1024, 90, 6, 2, 3); m = .45 * f1 + .35 * f2 + .2 * f3
lo, hi = np.array([146, 110, 74.]), np.array([222, 192, 152.]); col[512:768] = lo + (hi - lo) * np.clip((m - .25) * 1.9, 0, 1)[..., None]; H[512:768] = f1 * .5 + f3 * .3
yy, xx = np.mgrid[0:256, 0:256]
for k in range(4):
    cx, cy = 128 + rng.uniform(-14, 14), 128 + rng.uniform(-14, 14); wob = noise(256, 256, 4, 4, 3, 20 + k) * 16; r = np.hypot(xx - cx, yy - cy) + wob; a = np.arctan2(yy - cy, xx - cx)
    ring = .5 + .5 * np.sin(r / 128 * 2 * np.pi * (15 + 3 * k)); fine = noise(256, 256, 60, 60, 2, 30 + k); v = .55 + .22 * ring + .23 * fine; c = np.array([124, 92, 62.]) + (np.array([212, 178, 136.]) - np.array([124, 92, 62.])) * v[..., None]
    c *= (1 - .28 * np.exp(-(r / 46)**2))[..., None]
    for q in range(5):  # drying cracks
        t = rng.uniform(-np.pi, np.pi); d = np.abs(np.angle(np.exp(1j * (a - t - .1 * np.sin(r / 20))))) * r; w = (d < 1.6 * np.clip(1 - r / rng.uniform(70, 125), 0, 1) + .2) & (r > 4); c[w] *= .35
    col[768:, k * 256:(k + 1) * 256] = c; H[768:, k * 256:(k + 1) * 256] = v * .4
save(col, 'log_color.png'); Hs = H.copy(); nm = normal(Hs, 5); nm[512:] = normal(H, 2.2)[512:]; save(nm, 'log_normal.png')
# charred: near black, alligator cracks along and across the grain, grey ash where the noise is high
N0 = 1024; yy, xx = np.mgrid[0:N0, 0:N0].astype(float); xw = xx + 60 * noise(N0, N0, 14, 14, 3, 40); yw = yy + 60 * noise(N0, N0, 14, 14, 3, 42); Q = rng.random((520, 2)) * (N0 / 1.7, N0); D = np.full((2, N0, N0), 1e9)
for px, py in Q:
    d = np.hypot(xw / 1.7 - px, yw - py); m0 = d < D[0]; D[1] = np.where(m0, D[0], np.minimum(D[1], d)); D[0] = np.where(m0, d, D[0])
cr = np.clip((D[1] - D[0]) / 9, .12, 1); ash = np.clip((noise(1024, 1024, 9, 14, 5, 41) - .62) * 4, 0, 1); g = col.mean(2) / 255
ch = (14 + 34 * g * cr)[..., None] * np.array([1.08, 1, .95]); ch = ch * (1 - ash[..., None] * .8) + ash[..., None] * .8 * (np.array([150, 146, 140.]) * (.6 + .5 * g[..., None])); save(ch, 'char_color.png')
# embers: cells glowing in the cracks, ash on top (tileable)
N = 512; P = rng.random((210, 2)) * N; y, x = np.mgrid[0:N, 0:N].astype(float); x = (x + 34 * noise(N, N, 9, 9, 4, 52)) % N; y = (y + 34 * noise(N, N, 9, 9, 4, 53)) % N; D = np.full((2, N, N), 1e9)
for px, py in P:
    dx = np.abs(x - px); dy = np.abs(y - py); d = np.hypot(np.minimum(dx, N - dx), np.minimum(dy, N - dy)); s = d < D[0]; D[1] = np.where(s, D[0], np.minimum(D[1], d)); D[0] = np.where(s, d, D[0])
e = np.clip(1 - (D[1] - D[0]) / 15, 0, 1) ** 1.1; hot = np.clip((noise(N, N, 5, 5, 4, 50) - .28) * 1.9, 0, 1); t = np.clip(e * hot * .75 + .5 * hot**2 * (.5 + noise(N, N, 30, 30, 4, 54)), 0, 1); fine = noise(N, N, 40, 40, 3, 51)
em = np.dstack([255 * np.clip(t * 1.9, 0, 1)**.9, 210 * np.clip(t * 1.25 - .12, 0, 1)**1.35, 110 * np.clip(t - .6, 0, 1)**1.5]) + (fine * 16)[..., None]; save(em, 'embers.png')
# cladding stone: neutral grey-beige, evened out so a vertex colour can vary it
s = Image.open(C / 'rock_08/diffuse.jpg').convert('RGB'); a = np.asarray(s).astype(float); low = np.asarray(s.filter(ImageFilter.GaussianBlur(60))).astype(float); a = a / low * low.mean((0, 1)); g = a.mean(2, keepdims=True); a = (g + (a - g) * .55); a = a / a.mean() * 150; save(a, 'stone_color.jpg', quality=92)
Image.open(C / 'rock_08/nor_gl.jpg').convert('RGB').save(O / 'stone_normal.png')
for f in ('log_color.png', 'log_normal.png', 'char_color.png', 'stone_normal.png'): Image.open(O / f).resize((512, 512), Image.LANCZOS).save(O / f)  # models carry these embedded: keep them small
W = Image.new('RGB', (1600, 400)); [W.paste(Image.open(O / f).convert('RGB').resize((400, 400)), (i * 400, 0)) for i, f in enumerate(['log_color.png', 'char_color.png', 'embers.png', 'stone_color.jpg'])]; W.save(R / 'shots/bath_tex.png')
