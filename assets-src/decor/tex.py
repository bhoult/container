#!/usr/bin/env python3
"""Pictures and small textures for the decor models, all generated here (numpy + Pillow). Run: python3 assets-src/decor/tex.py [name...]"""
import numpy as np, math, pathlib, random, sys, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
OUT = pathlib.Path(__file__).resolve().parents[1] / 'cache/decor/tex'; OUT.mkdir(parents=True, exist_ok=True); FN = {}
def tex(f): FN[f.__name__] = f; return f
def hx(h): return np.array([int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
def save(a, name):
    a = np.asarray(a); a = np.repeat(a[..., None], 3, 2) if a.ndim == 2 else a; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / name); print(name, a.shape)
def noise(h, w, cell, seed=0, octaves=4, gain=.5, tile=False):
    """Smooth value noise in about -1..1; cell = size of the largest blobs in pixels."""
    r = np.random.default_rng(seed); out = np.zeros((h, w)); amp, tot = 1., 0.
    for _ in range(octaves):
        gh, gw = max(2, int(round(h / cell))), max(2, int(round(w / cell))); g = r.uniform(-1, 1, (gh, gw)).astype(np.float32)
        if tile: g = np.pad(g, 3, 'wrap'); im = Image.fromarray(g).resize((int((gw + 6) * w / gw), int((gh + 6) * h / gh)), Image.BICUBIC); oy, ox = int(3 * h / gh), int(3 * w / gw); a = np.asarray(im)[oy:oy + h, ox:ox + w]
        else: a = np.asarray(Image.fromarray(np.pad(g, 1, 'edge')).resize((int(w * (gw + 2) / gw) + 1, int(h * (gh + 2) / gh) + 1), Image.BICUBIC)); oy, ox = int(h / gh), int(w / gw); a = a[oy:oy + h, ox:ox + w]
        out += amp * a; tot += amp; amp *= gain; cell = max(1.5, cell / 2)
    return out / tot * 1.6
def blur(a, r):
    n = max(1, int(r * 3)); k = np.exp(-.5 * (np.arange(-n, n + 1) / r) ** 2); k /= k.sum(); a = np.asarray(a, float)
    for ax in (0, 1):
        q = np.pad(a, [(n, n) if i == ax else (0, 0) for i in range(a.ndim)], 'edge'); m = a.shape[ax]; a = sum(w * np.take(q, range(i, i + m), ax) for i, w in enumerate(k))
    return a
def normal_from(h, k=2., wrap=True):
    r = (lambda a, s, x: np.roll(a, s, x)) if wrap else (lambda a, s, x: np.concatenate([a[:1] if x == 0 else a[:, :1], a[:-1] if x == 0 else a[:, :-1]], x) if s == 1 else np.concatenate([a[1:] if x == 0 else a[:, 1:], a[-1:] if x == 0 else a[:, -1:]], x))
    dx = (r(h, -1, 1) - r(h, 1, 1)) * k; dy = (r(h, 1, 0) - r(h, -1, 0)) * k; n = np.stack([-dx, -dy, np.ones_like(h)], 2); return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5
def mix(a, b, t): t = np.asarray(t); t = t[..., None] if t.ndim == 2 else t; return a * (1 - t) + b * t
def smooth(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def paper(h, w, seed=0): return 1 + .012 * noise(h, w, 5, seed, 2) + .012 * noise(h, w, 300, seed + 1, 2)
def ss(w, h, k=3): im = Image.new('RGB', (w * k, h * k)); return im, ImageDraw.Draw(im)
def spline(pts, n=24, closed=True):
    P = [np.array(p, float) for p in pts]; N = len(P); o = []
    for i in range(N if closed else N - 1):
        a, b, c, d = (P[(i + j) % N] for j in (-1, 0, 1, 2)) if closed else (P[max(0, min(N - 1, i + j))] for j in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False): o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o

# ------------------------------------------------------------ mountains from a heightfield
def terrain(N, seed, octaves=11, freq=2.2):
    """Eroded-looking fractal: each octave is damped where the slope so far is steep."""
    y, x = np.mgrid[0:N, 0:N] / N * freq; r = np.random.default_rng(seed); G = r.uniform(-1, 1, (512, 512)); a = np.zeros((N, N)); b = 1.; dx = np.zeros_like(a); dy = np.zeros_like(a); f = 1.; c, s = .8, .6; px, py = x + 7.3, y + 3.1
    for _ in range(octaves):
        ix, iy = np.floor(px).astype(int), np.floor(py).astype(int); fx, fy = px - ix, py - iy; ux, uy = fx ** 3 * (fx * (fx * 6 - 15) + 10), fy ** 3 * (fy * (fy * 6 - 15) + 10); dux, duy = 30 * fx * fx * (fx * (fx - 2) + 1), 30 * fy * fy * (fy * (fy - 2) + 1)
        g = lambda i, j: G[(iy + j) & 511, (ix + i) & 511]; A, B, C, D = g(0, 0), g(1, 0), g(0, 1), g(1, 1); n = A + (B - A) * ux + (C - A) * uy + (A - B - C + D) * ux * uy
        dx += dux * ((B - A) + (A - B - C + D) * uy); dy += duy * ((C - A) + (A - B - C + D) * ux); a += b * n / (1 + dx * dx + dy * dy); b *= .5; px, py = 2 * (c * px - s * py), 2 * (s * px + c * py)
    return a
def mountain(w, h, seed=3, fov=.62, cam=(.5, .02), alt=.18, peak=.42, sun=(-.75, .42, -.25), haze=.9, tilt=.02, freq=2.2, ridge=None):
    """Voxel-column render of a heightfield. Returns shading (0..1), depth (0 near .. 1 far, 2 = sky)."""
    N = 1536; H = terrain(N, seed, freq=freq); H = (H - H.min()) / (H.max() - H.min()); yy, xx = np.mgrid[0:N, 0:N] / N
    H = H * (.25 + .75 * smooth(.15, .75, yy)) * (1 - .55 * smooth(.8, 1., yy)); gy, gx = np.gradient(H * peak * N); nrm = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); L = np.array(sun) / np.linalg.norm(sun); lam = np.clip((-gx * L[0] + L[1] - gy * L[2]) * nrm, 0, 1)
    # cast shadows: march towards the sun
    sh = np.ones_like(H); hh = H * peak; 
    for k in range(1, 90): t = k * 2.2 / N * (1 + k * .02); ox, oy = int(round(L[0] * t * N / hypot2(L))), int(round(L[2] * t * N / hypot2(L))); sh = np.minimum(sh, 1 - smooth(0, .004, np.roll(np.roll(hh, -ox, 1), -oy, 0) - hh - t * L[1] / hypot2(L)))
    steep = 1 - nrm; snow = smooth(.34, .22, steep + .10 * noise(N, N, 14, seed + 5, 4)) * smooth(.10, .32, H + .06 * noise(N, N, 60, seed + 6)); rock = .20 + .08 * noise(N, N, 10, seed + 7, 4); alb = rock * (1 - snow) + .92 * snow
    col = alb * (lam * sh * 1.05 + .16 + .10 * nrm)
    W, Hh = w * 2, h * 2; img = np.zeros((Hh, W)); dep = np.full((Hh, W), 2.); top = np.full(W, Hh); cx = (np.arange(W) / W - .5) * fov * 2; z = .06; rows = np.arange(Hh)[:, None]; f = Hh * (w / h) / (fov * 2)
    gh = lambda: None; base = hh[int(cam[1] * N) + 2, int(cam[0] * N)] + alt
    while z < .97:
        x = cam[0] + cx * z; yv = cam[1] + z; ok = (x > 0) & (x < .999) & (yv < .999); ix = np.clip(x * (N - 1), 0, N - 2); iy = min(yv, .998) * (N - 1); i0, j0 = ix.astype(int), int(iy); fx, fy = ix - i0, iy - j0
        S = lambda A: (A[j0, i0] * (1 - fx) + A[j0, i0 + 1] * fx) * (1 - fy) + (A[j0 + 1, i0] * (1 - fx) + A[j0 + 1, i0 + 1] * fx) * fy
        sy = (Hh * (.5 + tilt) - (S(hh) - base) / z * f).astype(int); sy = np.clip(sy, 0, Hh); m = ok & (sy < top)
        if m.any(): lo = int(sy[m].min()); band = rows[lo:]; M = (band >= sy) & (band < top) & m; c = S(col); img[lo:][M] = np.broadcast_to(c, M.shape)[M]; dep[lo:][M] = z; top = np.where(m, sy, top)
        z *= 1.0011
    img = np.asarray(Image.fromarray(img.astype(np.float32)).resize((w, h), Image.BOX)); d = np.asarray(Image.fromarray(dep.astype(np.float32)).resize((w, h), Image.BOX)); return img, d
def hypot2(L): return math.hypot(L[0], L[2])
def grain(a, k, seed): r = np.random.default_rng(seed); g = blur(r.normal(0, 1, a.shape[:2]), .7); return a + (g * k)[..., None] if a.ndim == 3 else a + g * k

@tex
def art_b():   # black and white mountain
    w, h = 1024, 768; s, d = mountain(w, h, seed=11, alt=.10, peak=.55, freq=2.0, tilt=.14); sky = np.linspace(.18, .62, h)[:, None] * np.ones((1, w)); c = noise(h, w, 420, 5, 6, .55); streak = np.asarray(Image.fromarray(c.astype(np.float32)).resize((w * 2, h), Image.BICUBIC))[:, :w]; sky = sky + .30 * smooth(-.1, .9, streak) * np.linspace(1, .5, h)[:, None]
    skym = smooth(1.0, 1.9, d); air = np.clip((d - .1) * .55, 0, .5); a = mix2(s, .55, air * (1 - skym)) * (1 - skym) + sky * skym
    lo, hi = np.percentile(a, [1.5, 99.3]); a = np.clip((a - lo) / (hi - lo), 0, 1); a = .035 + .93 * (a ** .85 * .55 + smooth(0, 1, a) * .45); yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; a *= 1 - .22 * (xx ** 2 + yy ** 2) ** 1.2 / 2; save(grain(a, .018, 2)[..., None] * np.array([1., .985, .955]), 'art_b.png')
def mix2(a, b, t): return a * (1 - t) + b * t
@tex
def art_d():   # layered hills at dusk, wide colour print
    w, h = 1024, 716; yy = np.linspace(0, 1, h)[:, None]; sky = mix(np.ones((h, w, 3)) * hx('8fa3a8'), hx('ecd9c0'), np.repeat(smooth(.0, .52, yy), w, 1)); sun = np.hypot((np.arange(w)[None] / w - .66) * w / h, yy - .36); sky = mix(sky, hx('f7e8cf'), .75 * np.exp(-(sun / .16) ** 2)); a = sky + .012 * noise(h, w, 200, 1)[..., None]
    cols = ['c9c4b6', 'a9b0aa', '87989a', '66807f', '4a6667', '33504f', '213a39']; x = np.arange(w) / w
    for i, c in enumerate(cols):
        r = np.random.default_rng(40 + i); base = .40 + .085 * i; amp = .10 + .012 * i; y = np.zeros(w); f, am = 1.1 + .2 * i, 1.
        for o in range(8): ph = r.uniform(0, 9); y += am * (np.abs(np.sin(x * f * math.pi + ph)) if o < 3 else np.sin(x * f * math.pi * 1.3 + ph)) * (1 if o < 3 else .5); f *= 2.07; am *= .46
        y = base - amp * (y - .9); m = smooth(-.0015, .0015, yy - y[None]); fog = np.clip((yy - y[None]) / .16, 0, 1); layer = mix(np.ones((h, w, 3)) * hx(c), hx(cols[max(0, i - 1)]) * .5 + hx('e6dccb') * .5, .55 * fog * (1 - i / 9)); a = mix(a, layer, m)
    save(grain(a * paper(h, w, 3)[..., None], .010, 4), 'art_d.png')
@tex
def art_a():   # cut-paper shapes
    w, h, k = 740, 1024, 3; im = Image.new('RGB', (w * k, h * k), '#efe6d6'); d = ImageDraw.Draw(im); S = lambda pts: [(x * w * k, y * h * k) for x, y in spline(pts)]
    d.polygon(S([(.12, .30), (.30, .13), (.58, .14), (.66, .28), (.52, .40), (.46, .54), (.24, .56), (.10, .46)]), fill='#b9583a'); d.polygon(S([(.50, .46), (.72, .38), (.90, .48), (.88, .70), (.74, .80), (.60, .72), (.62, .60), (.48, .56)]), fill='#24393c')
    d.polygon(S([(.14, .70), (.30, .62), (.48, .66), (.56, .78), (.44, .88), (.22, .89), (.10, .81)]), fill='#d49a3c'); d.ellipse([.66 * w * k, .15 * h * k, .87 * w * k, (.15 * h + .21 * w) * k], fill='#24393c'); d.polygon(S([(.31, .27), (.42, .24), (.47, .31), (.38, .38), (.29, .35)]), fill='#efe6d6')
    for i in range(5): x = (.66 + i * .035) * w * k; d.line([(x, .84 * h * k), (x, .90 * h * k)], fill='#b9583a', width=int(.008 * w * k))
    a = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255; a = a * paper(h, w, 7)[..., None] + (.018 * noise(h, w, 9, 8, 3))[..., None]; save(a, 'art_a.png')
def leafpoly(cx, cy, L, W, ang, bend=0., tip=1.):
    p = []; n = 26
    for s in (1, -1):
        for i in range(n + 1): t = i / n if s == 1 else 1 - i / n; ww = W * math.sin(math.pi * t ** tip) ** .85; x, y = t * L, s * ww / 2 + bend * L * t * t; p.append((cx + x * math.cos(ang) - y * math.sin(ang), cy + x * math.sin(ang) + y * math.cos(ang)))
    return p
def branch_print(w, h, seed, col, bg, kind='euc', k=3):
    """Botanical print: watercolour-like silhouettes with overlapping translucent leaves."""
    r = random.Random(seed); acc = np.ones((h, w, 3)) * hx(bg); c = hx(col); stem = spline([(.50, .95), (.47, .72), (.53, .5), (.49, .28), (.55, .10)], 40, False); pts = [(x * w, y * h) for x, y in stem]
    def stamp(draw, dens):
        nonlocal acc
        m = Image.new('L', (w * k, h * k)); draw(ImageDraw.Draw(m)); a = np.asarray(m.resize((w, h), Image.LANCZOS), float) / 255; edge = np.clip(a - blur(a, 5), 0, 1); tone = a * (dens + .10 * noise(h, w, 60, r.randrange(9999), 3)) + .35 * edge * a; acc = acc * (1 - tone[..., None] * (1 - c))
    stamp(lambda d: d.line([(x * k, y * k) for x, y in pts], fill=255, width=int(.007 * w * k), joint='curve'), .85); n = 22 if kind == 'euc' else 30
    for i in range(n):
        t = .06 + .92 * i / n; j = min(len(pts) - 2, int(t * (len(pts) - 1))); x, y = pts[j]; dx, dy = pts[j + 1][0] - x, pts[j + 1][1] - y; a0 = math.atan2(dy, dx); s = 1 if i % 2 else -1; sz = (1 - .55 * abs(t - .35) / .65)
        if kind == 'euc': L, W = .30 * w * sz * r.uniform(.85, 1.1), .17 * w * sz * r.uniform(.85, 1.1); ang = a0 + s * r.uniform(.75, 1.15)
        else: L, W = .44 * w * sz * r.uniform(.9, 1.1), .062 * w * sz; ang = a0 + s * r.uniform(.65, .85)
        poly = leafpoly(x, y, L, W, ang, s * -.12, .85); stamp(lambda d: d.polygon([(px * k, py * k) for px, py in poly], fill=255), r.uniform(.55, .82)); acc_vein(acc, x, y, L, ang, s * -.12, hx(bg), w)
    if kind != 'euc': pass
    return acc * paper(h, w, seed)[..., None]
def acc_vein(a, x, y, L, ang, bend, bg, w):
    for t in np.linspace(.05, .9, 160):
        px, py = x + t * L * math.cos(ang) - bend * L * t * t * math.sin(ang), y + t * L * math.sin(ang) + bend * L * t * t * math.cos(ang); i, j = int(py), int(px)
        if 0 <= i < a.shape[0] and 0 <= j < a.shape[1]: a[i, j] = a[i, j] * .72 + bg * .28
@tex
def art_c(): save(branch_print(768, 1024, 4, '3d5a45', 'f2ede1'), 'art_c.png')
@tex
def art_e():   # contour map of an invented valley with a lake
    w, h, k = 820, 1024, 2; W, H = w * k, h * k; y, x = np.mgrid[0:H, 0:W] / W; f = lambda cx, cy, rx, ry, a=0.: np.exp(-(((x - cx) * math.cos(a) + (y - cy) * math.sin(a)) / rx) ** 2 - ((-(x - cx) * math.sin(a) + (y - cy) * math.cos(a)) / ry) ** 2)
    z = 1.05 * f(.26, .34, .24, .20, .5) + .80 * f(.80, .24, .17, .24, -.3) + .72 * f(.74, 1.02, .30, .17, -.35) + .38 * f(.12, .98, .16, .20) - .42 * f(.50, .72, .27, .115, -.55) + .085 * blur(noise(H, W, 420, 41, 3, .45), 9) + .10 * blur(noise(H, W, 210, 57, 2, .4), 9) * (1 - .8 * f(.50, .72, .30, .17, -.55)) + .16 * y; z = blur(z, 5)
    gy, gx = np.gradient(z); g = np.hypot(gx, gy) + 1e-7; step = .052; q = z / step; near = np.abs(q - np.round(q)) * step / g; big = np.round(q) % 5 == 0   # distance to the nearest contour in pixels: lines keep their width on any slope
    lv = -.055; shore = np.abs(z - lv) / g; lake = smooth(1., -1., (z - lv) / g); wid = np.where(big, 2.7, 1.6); ink = smooth(wid + .9, wid - .9, near) * np.where(big, .95, .85) * smooth(.00012, .00035, g) * (1 - lake); ink = np.maximum(ink, smooth(3.4, 1.6, shore) * .95)
    rip = (z - lv) / .022; wave = np.abs(rip - np.round(rip)) * .022 / g; ink = np.maximum(ink, lake * smooth(1.7, .4, wave) * .30)
    m = .085; box = smooth(-1., 1., np.minimum.reduce([x * W - m * W, (1 - m) * W - x * W, y * W - m * W, H - m * W - y * W])); im = np.ones((H, W, 3)) * hx('f3eee2'); im = mix(im, hx('9fb9b7'), lake * box * .85); im = mix(im, hx('2b2f2e'), ink * box)
    im = im.reshape(h, k, w, k, 3).mean((1, 3)); save(im * paper(h, w, 9)[..., None], 'art_e.png')
@tex
def art_f():   # low sun over striped water
    w, h, k = 768, 1024, 3; im = Image.new('RGB', (w * k, h * k), '#e9dcc3'); d = ImageDraw.Draw(im); cx, cy, R = .5 * w, .40 * h, .30 * w; d.ellipse([(cx - R) * k, (cy - R) * k, (cx + R) * k, (cy + R) * k], fill='#cf6a3d'); y = .47 * h; i = 0; cols = ['#2f4a4c', '#4d6a66', '#7c8f7f', '#b9a27a', '#2f4a4c', '#8a5a3c', '#24383b']
    while y < h * .93: t = (.010 + .0065 * i) * h; d.rectangle([.10 * w * k, y * k, .90 * w * k, (y + t) * k], fill=cols[i % len(cols)]); y += t + .008 * h; i += 1
    m = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255; save(m * paper(h, w, 21)[..., None] + (.03 * noise(h, w, 4, 22, 2) * (m.mean(2) < .8))[..., None], 'art_f.png')
@tex
def art_g():   # one brush circle
    n = 1024; yy, xx = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]; ang = (np.arctan2(yy, xx) + 2.0) % (2 * math.pi) / (2 * math.pi); r = np.hypot(xx, yy); R = .56 + .025 * np.sin(ang * 7) + .02 * ang; wid = .085 * (1 - .45 * ang) * (1 + .15 * np.sin(ang * 9)); u = (r - R) / wid
    br = noise(256, 1024, 6, 3, 3); ui = np.clip(((u + 1.2) / 2.4 * 255), 0, 255).astype(int); vi = np.clip(ang * 200, 0, 1023).astype(int); streak = br[ui, vi] + .5 * noise(n, n, 30, 5); body = smooth(1.05, .85, np.abs(u) + .10 * noise(n, n, 12, 8, 3)); dry = smooth(.15, 1.0, ang); ink = body * (1 - smooth(-.25, .25, streak - 1.05 + 1.35 * dry)) * smooth(1., .985, ang); ink = np.clip(ink * 1.05, 0, 1)
    save(mix(np.ones((n, n, 3)) * hx('f1ebdd'), hx('22211f'), ink * .94) * paper(n, n, 30)[..., None], 'art_g.png')
def pines(w, h, seed, layers=6, tone=(.80, .10), warm=(1, .99, .97)):
    a = np.ones((h, w)) * np.linspace(.90, .78, h)[:, None]; a += .05 * noise(h, w, 300, seed, 3); k = 2
    for L in range(layers):
        t = L / (layers - 1); r = random.Random(seed * 10 + L); m = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(m); hgt = h * (.13 + .42 * t ** 1.4); base = h * (.44 + .50 * t); x = -.05 * w; ridge = lambda q: math.sin(q / w * 5 + L * 1.7) * .035 * h + math.sin(q / w * 13 + L) * .01 * h
        while x < w * 1.05:
            H = hgt * r.uniform(.55, 1.1); by = base + ridge(x) + r.uniform(0, .02) * h; W = H * r.uniform(.15, .21); n = max(8, int(H / 7)); lp, rp = [], []
            for i in range(n + 1): f = i / n; ww = W * f ** .85; j = r.uniform(.7, 1.15); lp += [(x - ww * j, by - H * (1 - f)), (x - ww * .42, by - H * (1 - f) - H / n * .25)]; j = r.uniform(.7, 1.15); rp += [(x + ww * j, by - H * (1 - f)), (x + ww * .42, by - H * (1 - f) - H / n * .25)]
            d.polygon([(p * k, q * k) for p, q in [(x, by - H * 1.03)] + lp + rp[::-1]], fill=255); x += W * r.uniform(.5, 1.5)
        for q in range(0, w, 4): d.rectangle([q * k, (base + ridge(q) - .01 * h) * k, (q + 4) * k, h * k], fill=255)
        s = np.asarray(m.resize((w, h), Image.LANCZOS), float) / 255; s = blur(s, .6 + (1 - t) * .9); c = tone[0] + (tone[1] - tone[0]) * t ** .8; yy = np.arange(h)[:, None] / h; fog = smooth(base / h - .10, base / h + .16, yy + .03 * noise(h, w, 200, seed + L, 3)) * (.80 - .62 * t); a = a * (1 - s) + s * (c * (1 - fog) + .86 * fog)
    return a
@tex
def art_h(): w, h = 700, 1024; a = pines(w, h, 5); save(grain(a, .02, 3)[..., None] * np.array([.985, .99, 1.]) , 'art_h.png')
@tex
def gallery(): # six small pictures in one 3 x 2 atlas of 341 x 512 cells
    A = np.zeros((1024, 1023, 3)); W, H = 341, 512; res = lambda a, crop=None: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), float) / 255
    A[:H, :W] = res(branch_print(W * 2, H * 2, 12, '4a4f52', 'f3eee3', 'fern')); s, d = mountain(1024, 768, seed=23, alt=.12, peak=.5, tilt=.12); sk = smooth(1., 1.9, d); m = (np.clip(s, 0, 1) ** .9 * (1 - sk) + sk * np.linspace(.55, .9, 768)[:, None])[:, 250:762]; A[:H, W:2 * W] = res(np.repeat(m[..., None], 3, 2) * np.array([1, .98, .94]))
    im = Image.new('RGB', (W * 3, H * 3), '#efe7d8'); q = ImageDraw.Draw(im); X, Y = W * 3, H * 3
    for i, (r, c) in enumerate([(.40, '#c98a5a'), (.30, '#e9dcc6'), (.21, '#34504f'), (.11, '#e9dcc6')]): q.pieslice([(.5 - r) * X, .62 * Y - r * X, (.5 + r) * X, .62 * Y + r * X], 180, 360, fill=c)
    q.rectangle([.10 * X, .62 * Y, .90 * X, .635 * Y], fill='#34504f'); q.ellipse([.62 * X, .13 * Y, .82 * X, .13 * Y + .20 * X], fill='#c98a5a'); A[:H, 2 * W:3 * W] = np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255 * paper(H, W, 2)[..., None]
    a = pines(W * 2, H * 2, 8, 5); A[H:, :W] = res(np.repeat(a[..., None], 3, 2)); im = Image.new('RGB', (W * 3, H * 3), '#24383b'); q = ImageDraw.Draw(im); q.ellipse([.24 * X, .16 * Y, .76 * X, .16 * Y + .52 * X], fill='#e8d9bb')
    for i in range(16): y = (.60 + i * .021) * Y; q.line([(px, y + 14 * math.sin(px / 90 + i * .9) * (1 + i * .1)) for px in range(int(.1 * X), int(.9 * X), 6)], fill='#e8d9bb', width=6)
    A[H:, W:2 * W] = np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255; im = Image.new('RGB', (W * 3, H * 3), '#f1ebdd'); q = ImageDraw.Draw(im); r = random.Random(3)
    for (x, y, w, h, c) in [(.18, .14, .30, .40, '#b9583a'), (.40, .36, .42, .26, '#d9a441'), (.24, .58, .26, .28, '#31474a'), (.56, .66, .22, .18, '#c9b79c')]: q.rounded_rectangle([x * X, y * Y, (x + w) * X, (y + h) * Y], .05 * X, fill=c)
    A[H:, 2 * W:3 * W] = np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255 * paper(H, W, 5)[..., None]; save(A, 'gallery.png')

# ------------------------------------------------------------ books and magazines
FONTS = ['/usr/share/fonts/truetype/lato/Lato-Medium.ttf', '/usr/share/fonts/truetype/lato/Lato-SemiboldItalic.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', '/usr/share/fonts/truetype/noto/NotoSerifDisplay-BoldItalic.ttf']
WORDS = 'Rivers,Timber,Bread,Winter,Moss,Harbour,Geology,Clouds,Gardens,Birds,Maps,Salt,Islands,Wool,Orchards,Cabins,Lichen,Tides,Clay,Weather,Joinery,Meadow,Granite,Stars,Kilns,Ferns,Bridges,Honey,Fjords,Paper,Glass,Trails,Soil,Light,Smoke,Lakes,Seeds,Deserts,Linen,Rooms,Fungi,Rain,Canoes,Walls,Dunes,Stone,Stoves,Ink'.split(',')
PAL = ['efe9dc', 'e8e0cf', 'f3f0e8', 'd9cdb5', 'c9b79c', 'b8583a', '8d3f2b', 'd09a3e', '6f7f63', '3f5a45', '2f4a5a', '23313f', '1f1f20', '7a8a90', 'a9b5b2', 'c9a9a0', '5b4636', 'e3c9a6', 'f0ede6', '94602f', '4c5f6d', 'ded7ca', 'a34b3c', '2d2a28']
@tex
def books():
    """1024 atlas: 2 rows of 24 spines (42.67 x 400 px), below them page edges and 6 front covers. Pixel cells are listed in books.json."""
    N = 1024; A = np.zeros((N, N, 3)); r = random.Random(77); meta = []; cw = N / 24
    for i in range(48):
        x0, x1 = int(round(i % 24 * cw)), int(round((i % 24 + 1) * cw)); y0 = (i // 24) * 400; w, h, k = x1 - x0, 400, 4; bg = PAL[i % 24] if i < 24 else r.choice(PAL); lum = hx(bg) @ [.3, .6, .1]; fg = r.choice(['2b2a28', '5b2d1f', '24383b', '6b4a2a']) if lum > .5 else r.choice(['efe6d2', 'd9b56a', 'e8e2d4', 'e0c9a0'])
        im = Image.new('RGB', (w * k, h * k), '#' + bg); d = ImageDraw.Draw(im); st = r.randrange(5)
        if st == 0: [d.rectangle([0, y * h * k, w * k, (y + .006) * h * k], fill='#' + fg) for y in (.07, .09, .90, .92)]
        if st == 1: d.rectangle([0, .10 * h * k, w * k, .30 * h * k], fill='#' + r.choice(PAL))
        if st == 2: d.rectangle([0, .82 * h * k, w * k, h * k], fill='#' + r.choice(PAL))
        if st == 3: d.rectangle([w * k * .16, .07 * h * k, w * k * .84, .075 * h * k], fill='#' + fg)
        t = r.choice(WORDS); t = t.upper() if r.random() < .5 else t; f = ImageFont.truetype(r.choice(FONTS), int(w * k * r.uniform(.42, .60))); tw = int(d.textlength(t, font=f)); lab = Image.new('L', (tw + 40, int(w * k)), 0); ImageDraw.Draw(lab).text((20, w * k / 2), t, font=f, fill=255, anchor='lm'); lab = lab.rotate(-90, expand=True)
        if lab.size[1] < .62 * h * k: ty = int((.36 if st == 1 else .16) * h * k); im.paste(Image.new('RGB', lab.size, '#' + fg), (int((w * k - lab.size[0]) / 2), ty), lab)
        d.ellipse([w * k * .38, .945 * h * k, w * k * .62, .945 * h * k + w * k * .24], fill='#' + fg); a = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255; sh = 1 - .16 * np.abs(np.linspace(-1, 1, w)) ** 3; a = a * sh[None, :, None] * (1 + .035 * noise(h, w, 3, i, 2))[..., None]; A[y0:y0 + h, x0:x1] = a; meta.append(dict(cell=[x0, y0, x1, y0 + h], col=bg))
    ph, pw = 224, 128; pg = np.ones((ph, pw, 3)) * hx('e9e0cc'); pg *= (1 + .10 * noise(1, pw, 2, 3, 2) + .02 * noise(ph, pw, 40, 4))[..., None]; A[800:, :pw] = pg; cov = []
    for i in range(6):
        x0 = 128 + i * 149; w, h, k = 149, 224, 3; bg = ['efe6d6', '24393c', 'b8583a', 'd9cdb5', '1f2a33', '6f7f63'][i]; im = Image.new('RGB', (w * k, h * k), '#' + bg); d = ImageDraw.Draw(im); W, H = w * k, h * k; fg = '#efe6d2' if i in (1, 2, 4, 5) else '#2b2a28'
        if i % 3 == 0: d.ellipse([.25 * W, .30 * H, .75 * W, .30 * H + .5 * W], fill='#c06a40' if i == 0 else '#3f5a45')
        elif i % 3 == 1: [d.arc([(.5 - q) * W, .62 * H - q * W, (.5 + q) * W, .62 * H + q * W], 180, 360, fill=fg, width=5) for q in (.1, .17, .24, .31, .38)]
        else: [d.polygon([(0, (.55 + j * .12) * H), (.3 * W, (.42 + j * .14) * H), (.62 * W, (.58 + j * .11) * H), (W, (.45 + j * .13) * H), (W, H), (0, H)], fill=c) for j, c in enumerate(['#d9b98a', '#9c5a3c', '#5b2f22'] if i == 2 else ['#a9b59a', '#55684f', '#2f3f30'])]
        d.text((W * .5, H * .13), WORDS[i * 7].upper(), font=ImageFont.truetype(FONTS[i % 2 * 2], int(W * .13)), fill=fg, anchor='mm'); a = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255; A[800:, x0:x0 + w] = a * (1 + .02 * noise(h, w, 4, 50 + i, 2))[..., None]; cov.append([x0, 800, x0 + w, 1024])
    save(A, 'books.png'); (OUT / 'books.json').write_text(json.dumps(dict(spines=meta, pages=[0, 800, 128, 1024], covers=cov)))
@tex
def mags():    # 2 x 2 magazine covers
    A = np.zeros((1024, 1024, 3)); W = H = 512; s, d = mountain(512, 512, seed=31, alt=.12, peak=.5, tilt=.2); sk = smooth(1., 1.9, d); m = np.clip(s, 0, 1)[..., None] * np.array([.93, .97, 1.06]) * (1 - sk[..., None]) + sk[..., None] * mix(np.ones((512, 512, 3)) * hx('9fb4bd'), hx('e8dcc8'), np.repeat(np.linspace(0, 1, 512)[:, None], 512, 1)); p = pines(512, 512, 14, 5); p = p[..., None] * np.array([.86, .95, .90])
    x = Image.new('RGB', (1024, 1024), '#d8cbb6'); q = ImageDraw.Draw(x); q.rectangle([0, 700, 1024, 1024], fill='#b89a78'); q.rounded_rectangle([250, 470, 780, 740], 60, fill='#6f7f63'); q.ellipse([600, 180, 760, 340], fill='#f0e6d2'); q.rectangle([676, 330, 684, 700], fill='#2b2a28'); x = np.asarray(x.resize((512, 512), Image.LANCZOS), float) / 255
    for i, (im, word, fg) in enumerate([(m, 'No. 12', '#ffffff'), (p, 'No. 8', '#22302c'), (x, 'No. 21', '#3a2d22'), (np.ones((512, 512, 3)) * hx('c06a40'), 'No. 5', '#f3e9d6')]):
        I = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(I); d.text((36, 28), word, font=ImageFont.truetype(FONTS[2], 84), fill=fg); d.text((38, 470), ['Winter', 'Forest', 'Rooms', 'Clay'][i], font=ImageFont.truetype(FONTS[0], 26), fill=fg)
        if i == 3: [d.ellipse([256 - q, 290 - q, 256 + q, 290 + q], outline='#f3e9d6', width=3) for q in range(20, 150, 14)]
        A[(i // 2) * 512:(i // 2) * 512 + 512, (i % 2) * 512:(i % 2) * 512 + 512] = np.asarray(I, float) / 255
    save(A, 'mags.png')
@tex
def wallpaper():
    w, h = 512, 320; yy = np.linspace(0, 1, h)[:, None]; a = mix(np.ones((h, w, 3)) * hx('30475a'), hx('e6b48c'), np.repeat(smooth(0, .7, yy), w, 1)); x = np.arange(w) / w
    for i, c in enumerate(['8a8794', '5f6d80', '3b4f63', '22334a']): y = .52 + .11 * i - .10 * np.abs(np.sin(x * (2 + i) + i * 2.1)) - .025 * np.sin(x * 17 + i); a = mix(a, hx(c), smooth(-.004, .004, yy - y[None]))
    save(a, 'wallpaper.png')

# ------------------------------------------------------------ leaves (length along u) and small materials
def leaf_tex(name, base, vein, dark, nv=9, veinw=.012, mott=.10, h=256, w=512, slope=.55, mid=.022, band=None, edge=None, quilt=.5, vk=.30):
    v, u = np.mgrid[-1:1:h * 1j, 0:1:w * 1j]; m = 1 - smooth(mid * .5, mid * 1.6, np.abs(v)); s = np.zeros((h, w)); hgt = np.zeros((h, w)); ph = (u - slope * np.abs(v) * .45 - .06 * v * v) * nv; fr = np.abs((ph % 1) - .5) * 2; s = smooth(1 - veinw * nv * 2.2, 1, fr) * smooth(1., .7, np.abs(v)) if nv else s; hgt = -(fr ** 3) * quilt if nv else hgt
    c = mix(np.ones((h, w, 3)) * hx(base), hx(dark), np.clip(.45 + mott * 4 * noise(h, w, 90, 3, 4) + .25 * np.abs(v), 0, 1))
    if band is not None: b = smooth(-.1, .35, noise(h, w * 2, 40, 9, 3)[:, ::2] * .5 + np.sin(u * 70 + 3 * noise(h, w, 120, 4)) * .55); c = mix(c, hx(band), b * .7)
    c = mix(c, hx(vein), np.clip(s * vk + m * .7, 0, 1)); 
    if edge: c = mix(c, hx(edge), smooth(.80, .86, np.abs(v) + .02 * noise(h, w, 60, 6)))
    save(c * (1 + .03 * noise(h, w, 6, 7, 2))[..., None], f'{name}.png'); save(normal_from(blur(hgt - m * .8 - s * .3, 2.), 3.5, False), f'{name}_n.png')
@tex
def leaves():
    leaf_tex('leaf_fig', '587a3a', 'a9bb74', '3a5a28', 7, .007, vk=.32); leaf_tex('leaf_rubber', '2f4a30', '7d8f5e', '1f3324', 16, .003, .06, quilt=.12); leaf_tex('leaf_monstera', '3f6b36', '9db878', '274a26', 6, .008); leaf_tex('leaf_snake', '4d6b48', '4d6b48', '33503a', 0, 0, .12, band='a9b898', edge='c9c27a', mid=.0001)
    leaf_tex('leaf_pothos', '5d8f3e', '9bbb6a', '3f6d2e', 5, .004); leaf_tex('leaf_olive', '7d8f68', 'b9c2a0', '5d7050', 0, 0, .1); leaf_tex('leaf_euc', '8fa596', 'c2cfc0', '6e877b', 5, .004)
@tex
def small():
    n = 256; a = noise(n, n, 24, 1, 5, .7, True); save(mix(np.ones((n, n, 3)) * hx('3a2c22'), hx('6a5442'), np.clip(.45 + .55 * a, 0, 1)), 'soil.png'); save(normal_from(a, 2.5), 'soil_n.png')
    a = np.asarray(Image.fromarray(noise(n, n // 4, 10, 2, 4, .6, True).astype(np.float32)).resize((n, n), Image.BICUBIC)); save(mix(np.ones((n, n, 3)) * hx('6d5a45'), hx('a08c70'), np.clip(.5 + .5 * a, 0, 1)), 'bark.png'); save(normal_from(a, 2.), 'bark_n.png')
    y = np.linspace(1, 0, 256)[:, None] * np.ones((1, 8)); g = .34 + .66 * np.exp(-((y - .45) / .30) ** 2); save(g[..., None] * np.array([1, .82, .58]) ** (1.4 - .5 * g[..., None]), 'shade.png')
    y = np.linspace(-1, 1, 256)[:, None] * np.ones((1, 8)); g = .45 + .55 * (1 - y * y); save(g[..., None] * np.array([1, .86, .66]), 'paper_glow.png')
    n = 256; yy, xx = np.mgrid[0:n, 0:n]; warp = (np.sin(xx / 4 * math.pi) * .5 + .5) ** .7; weft = (np.sin(yy / 4 * math.pi) * .5 + .5) ** .7; over = ((xx // 4 + yy // 4) % 2); hgt = np.where(over, warp, weft) + .25 * noise(n, n, 6, 5, 2, .5, True); save(normal_from(hgt, 1.1), 'weave_n.png')
    n = 512; yy, xx = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]; r = np.hypot(xx, yy); g = .045 + .02 * np.sin(r * 900) + .03 * (np.abs(((r * 14) % 1) - .5) < .06); lab = r < .33; c = np.ones((n, n, 3)) * g[..., None]; ring = lambda q, t: np.abs(r - q) < t; c = np.where(lab[..., None], hx('c8743f'), c); c = np.where((ring(.27, .006) | ring(.18, .004))[..., None], hx('f0e2c8'), c); c = np.where((r < .022)[..., None], hx('111111'), c); save(c, 'vinyl.png')
LAND = [  # rough coastlines (longitude, latitude), good enough for a globe across a room
 [(-168,66),(-156,71),(-128,70),(-110,68),(-95,72),(-82,69),(-88,64),(-94,59),(-82,55),(-79,52),(-77,58),(-76,62),(-66,58),(-57,53),(-65,49),(-66,44),(-70,42),(-75,38),(-76,35),(-81,31),(-80,26),(-83,29),(-90,30),(-97,27),(-97,21),(-91,18),(-87,21),(-88,16),(-83,14),(-82,9),(-78,8),(-85,11),(-94,16),(-105,20),(-112,28),(-115,31),(-110,23),(-117,33),(-124,40),(-124,48),(-134,58),(-150,60),(-160,55),(-157,59),(-165,62)],
 [(-78,8),(-72,12),(-61,10),(-51,4),(-50,0),(-36,-6),(-39,-15),(-41,-22),(-48,-27),(-54,-34),(-58,-38),(-65,-42),(-67,-48),(-69,-53),(-74,-51),(-73,-40),(-71,-30),(-70,-19),(-76,-14),(-81,-5),(-79,2)],
 [(-17,15),(-16,22),(-10,30),(-5,36),(10,37),(11,33),(20,31),(32,31),(36,23),(43,12),(51,12),(46,3),(40,-5),(40,-15),(35,-20),(32,-28),(26,-34),(18,-34),(14,-24),(12,-15),(13,-6),(9,3),(3,6),(-8,4),(-13,9)],
 [(-9,37),(-9,43),(-2,44),(-4,48),(3,51),(8,54),(9,57),(13,55),(20,55),(24,59),(29,60),(22,61),(25,65),(18,60),(12,56),(6,59),(12,65),(20,70),(30,70),(42,67),(60,69),(70,73),(85,74),(104,78),(130,72),(160,70),(180,68),(178,63),(164,60),(162,52),(156,57),(143,59),(137,54),(141,48),(130,42),(128,35),(122,39),(119,35),(122,30),(114,22),(107,20),(109,12),(105,9),(101,13),(104,1),(98,9),(97,17),(90,22),(80,15),(78,8),(73,18),(67,25),(57,26),(50,30),(56,24),(59,22),(52,16),(43,13),(35,28),(36,36),(27,37),(24,38),(20,40),(13,45),(18,40),(12,42),(5,43),(-1,37)],
 [(114,-22),(122,-18),(131,-12),(137,-12),(140,-17),(142,-11),(146,-19),(153,-26),(150,-37),(141,-38),(132,-32),(116,-35)],[(-45,60),(-22,70),(-18,80),(-40,83),(-60,80),(-68,76),(-54,69)],[(-5,50),(1,51),(0,54),(-3,58),(-6,57),(-4,54)],[(131,33),(136,34),(141,37),(143,43),(140,42),(136,36)],[(96,5),(104,-3),(114,-8),(106,-6)],[(109,1),(117,6),(117,-3),(111,-3)],[(131,-1),(141,-3),(150,-10),(141,-9)],[(44,-16),(50,-15),(47,-25),(44,-22)],[(173,-35),(178,-38),(168,-46),(172,-41)],[(-24,65),(-14,65),(-18,63)],
 [(-180,-78),(-120,-74),(-60,-74),(-58,-64),(-66,-68),(-30,-78),(0,-70),(60,-67),(120,-66),(170,-72),(180,-78),(180,-90),(-180,-90)]]
@tex
def globe():
    w, h, k = 1024, 512, 2; m = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(m); r = random.Random(2)
    for poly in LAND:
        p = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]; n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6)); flat = min(a[1], b[1]) < -76
            for t in range(n): f = t / n; j = 0 if flat or abs(a[0]) > 178 else 1.1; p.append((a[0] + (b[0] - a[0]) * f + r.uniform(-j, j), a[1] + (b[1] - a[1]) * f + r.uniform(-j, j)))
        d.polygon([((x + 180) / 360 * w * k, (90 - y) / 180 * h * k) for x, y in p], fill=255)
    L = np.asarray(m.filter(ImageFilter.GaussianBlur(2)).resize((w, h), Image.LANCZOS), float) / 255; L = smooth(.4, .6, L); sea = np.ones((h, w, 3)) * hx('40606b'); glow = blur(L, 7); sea = mix(sea, hx('8fb0b2'), np.clip(glow * .9, 0, 1) * (1 - L)); land = mix(np.ones((h, w, 3)) * hx('d8c398'), hx('a9915e'), np.clip(.4 + .6 * noise(h, w, 60, 4, 5), 0, 1)); a = mix(sea, land, L); g = np.zeros((h, w), bool); g[::h // 12] = True; g[:, ::w // 24] = True; a = np.where(g[..., None], a * .82, a); e = np.abs(L - .5) < .3; a = np.where(e[..., None], a * .72, a); save(a, 'globe.png')
@tex
def basket():   # seagrass weave, tiles every 0.24 m: strands run along u, over and under upright stakes
    n = 512; rows, st = 16, 12; yy, xx = np.mgrid[0:n, 0:n] / n; r = np.random.default_rng(6); row = (yy * rows).astype(int); fy = yy * rows - row; par = row % 2; wave = np.sin((xx * st + par) * math.pi); body = np.sqrt(np.clip(1 - (2 * fy - 1) ** 2, 0, 1)); hgt = body * (.55 + .45 * wave); stake = np.sqrt(np.clip(1 - ((((xx * st) % 1) - .5) * 3.6) ** 2, 0, 1)) * .62; H = np.maximum(hgt, stake); fib = noise(n * 2, n, 5, 3, 3, .6, True)[:n * 2:2] ; twist = .5 + .5 * np.sin((xx * 90 + fy * 5 + r.uniform(0, 6, rows)[row]) * 2)
    tone = r.uniform(-.5, .5, rows)[row] * .5 + .35 * noise(n, n, 60, 8, 3, .6, True) + .25 * fib + .25 * (twist - .5); c = mix(np.ones((n, n, 3)) * hx('cfb588'), hx('a48658'), np.clip(.42 - tone * .8, 0, 1)); c *= (.42 + .58 * smooth(.0, .60, H))[..., None]; save(c, 'basket.png'); save(normal_from(blur(H, 1.6) * 7 + twist * .4 + fib * .3, .9), 'basket_n.png')
@tex
def rattan(): a = noise(64, 512, 40, 2, 4, .6, True); f = np.asarray(Image.fromarray(noise(64, 64, 8, 3, 3).astype(np.float32)).resize((512, 64), Image.BICUBIC)); save(mix(np.ones((64, 512, 3)) * hx('d0aa74'), hx('9a7040'), np.clip(.35 + .35 * a + .35 * f, 0, 1)), 'rattan.png')
@tex
def palette():   # swatches for kit.PALETTE: 8 x 8 cells of 8 pixels
    src = (pathlib.Path(__file__).parent / 'kit.py').read_text(); P = eval(src[src.index('PALETTE = ') + 10:src.index('\nPALI')]); c = np.full((64, 64, 3), .5); o = np.zeros((64, 64, 3)); o[..., 0] = 1; o[..., 1] = .6
    for i, (h, r) in enumerate(P.values()): y, x = i // 8 * 8, i % 8 * 8; c[y:y + 8, x:x + 8] = hx(h); o[y:y + 8, x:x + 8] = (1, r, 0)
    save(c, 'palette.png'); save(o, 'palette_orm.png')
if __name__ == '__main__':
    for n in (sys.argv[1:] or FN): FN[n]()
