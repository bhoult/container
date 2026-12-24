#!/usr/bin/env python3
"""Make the shared tileable PBR sets (BRIEF.md "Shared texture sets") in public/assets/textures/.
  tools/run.sh cpu 4G python3 -I tools/make-textures.py [set ...]      no names = all; then: node tools/index-assets.mjs
  ... --measure      only measure avg again from every packed colour map (make also does it for each set it writes)
Photo sources (Poly Haven, ambientCG; both CC0) are fetched on demand to assets-src/cache/ and graded to a target colour; tiles, rugs,
planks and paint are composed here so that sizes are true. Conventions: every map is flipped vertically before encoding, because KTX2
textures are uploaded without flipY; so image "up" is +V and an OpenGL normal map (green = +V) lights correctly with normalScale.y > 0.
"""
import json, os, pathlib, subprocess, sys, tempfile, zipfile
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / 'public/assets/textures'; CACHE = ROOT / 'assets-src/cache'
TOKTX = pathlib.Path.home() / '.local/opt/ktx-4.4.2/bin/toktx'; SETS = {}
F = np.float32

# ---------- basics
def s2l(v): v = np.asarray(v, F); return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4).astype(F)
def l2s(v): v = np.clip(np.asarray(v, F), 0, 1); return np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055).astype(F)
def hexl(h): return s2l([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
LW = np.array([.2126, .7152, .0722], F)
def lum(c): return c @ LW
def freqs(N): f = np.fft.fftfreq(N) * N; return np.meshgrid(np.fft.rfftfreq(N) * N, f)      # cycles per tile: fx, fy
def blur(a, sx, sy=None):
    """Periodic gaussian blur, sigma in pixels (sx along U, sy along V)."""
    sy = sx if sy is None else sy
    if a.ndim == 3: return np.stack([blur(a[..., k], sx, sy) for k in range(a.shape[2])], -1)
    H, W = a.shape; fx = np.fft.rfftfreq(W)[None]; fy = np.fft.fftfreq(H)[:, None]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2)), (H, W)).astype(F)
def noise(N, lo, hi, seed, beta=1., ax=1., ay=1.):
    """Periodic noise of unit variance with wavelengths between N/hi and N/lo pixels (lo, hi in cycles per tile). ax, ay above 1 stretch the pattern along U, V (brushed lines along U: ax 40), below 1 they shorten it."""
    r = np.random.default_rng(seed); fx, fy = freqs(N); f = np.hypot(fx * ax, fy * ay); f[0, 0] = 1
    a = f ** -beta * np.exp(-(f / hi) ** 4) * (1 - np.exp(-(f / lo) ** 4)); a[0, 0] = 0
    n = np.fft.irfft2(np.fft.rfft2(r.standard_normal((N, N))) * a, (N, N)); return (n / n.std()).astype(F)
def h2n(h, px):
    """Height (m) to an OpenGL normal map; px = metres per pixel."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    return nrm(np.stack([-gx, gy, np.ones_like(h)], -1))
def nrm(n): return (n / np.linalg.norm(n, axis=-1, keepdims=True)).astype(F)
def nmix(a, b, k=1.):
    """Add the detail normal b (strength k) to a."""
    return nrm(np.stack([a[..., 0] / a[..., 2] + k * b[..., 0] / b[..., 2], a[..., 1] / a[..., 2] + k * b[..., 1] / b[..., 2], np.ones(a.shape[:2], F)], -1))
def nscale(n, k): return nrm(np.stack([n[..., 0] * k, n[..., 1] * k, np.maximum(n[..., 2], .05)], -1))
def flat(N): n = np.zeros((N, N, 3), F); n[..., 2] = 1; return n
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def resize(a, w, h):
    if a.shape[1] == w and a.shape[0] == h: return a
    ch = [np.asarray(Image.fromarray(a[..., k] if a.ndim == 3 else a, 'F').resize((w, h), Image.LANCZOS if w < a.shape[1] else Image.BICUBIC)) for k in range(a.shape[2] if a.ndim == 3 else 1)]
    return np.stack(ch, -1) if a.ndim == 3 else ch[0]
def grid(N): v = (np.arange(N, dtype=F) + .5) / N; return np.meshgrid(v, v)       # u right, v down, 0..1

# ---------- sources
def credit(name, kind, who, url):
    d = ROOT / 'docs/credits'; d.mkdir(parents=True, exist_ok=True); (d / f'{name}.txt').write_text(f'{name} | {kind} | {who} | {url} | CC0\n')
def fetch(src, res):
    kind, name = src.split(':'); d = CACHE / ('texture' if kind == 'ph' else 'acg') / (name if kind == 'ph' else f'{name}_{res}')
    if kind == 'ph':
        d = CACHE / 'texture' / f'{name}_{res}'
        if not (d / 'info.json').exists():
            subprocess.run([sys.executable, str(ROOT / 'tools/polyhaven.py'), 'texture', name, res], check=True, stdout=subprocess.DEVNULL); (CACHE / 'texture' / name).rename(d)
            for f in d.glob('displacement.*'): f.unlink()
    elif not d.exists():
        d.mkdir(parents=True); z = d / 'x.zip'; subprocess.run(['curl', '-sfL', '--retry', '3', '-m', '600', '-A', 'container-viz/0.1', f'https://ambientcg.com/get?file={name}_{res.upper()}-JPG.zip', '-o', str(z)], check=True)
        with zipfile.ZipFile(z) as f:
            for m in f.namelist():
                for want, to in (('_Color.', 'diffuse'), ('_NormalGL.', 'nor_gl'), ('_Roughness.', 'rough'), ('_AmbientOcclusion.', 'ao'), ('_Metalness.', 'metal')):
                    if want in m and m.lower().endswith('.jpg'): (d / f'{to}.jpg').write_bytes(f.read(m))
        z.unlink(); credit(name, 'texture', 'Lennart Demes (ambientCG)', f'https://ambientcg.com/a/{name}')
    return d
class Src:
    """A photo set as arrays: c linear colour, n normal, ao, r, m. rot90 turns vertical grain to run along U (turning the normals too)."""
    def __init__(s, src, res='2k', rot=False, px=None):
        d = fetch(src, res); im = lambda f: np.asarray(Image.open(f).convert('RGB'), F) / 255
        find = lambda *n: next((p for k in n for p in d.glob(k + '.*')), None)
        s.c = s2l(im(find('diffuse'))); N = s.c.shape[0]; s.n = im(find('nor_gl')) * 2 - 1; arm = find('arm')
        if arm: a = im(arm); s.ao, s.r, s.m = a[..., 0], a[..., 1], a[..., 2]
        else: one = lambda k, v: im(find(k))[..., 0] if find(k) else np.full((N, N), v, F); s.ao, s.r, s.m = one('ao', 1), one('rough', .6), one('metal', 0)
        if s.c.shape[0] != s.c.shape[1]:
            q = min(s.c.shape[:2]); s.c, s.n, s.ao, s.r, s.m = [x[:q, :q] for x in (s.c, s.n, s.ao, s.r, s.m)]
        if rot: s.c, s.n, s.ao, s.r, s.m = [np.rot90(x).copy() for x in (s.c, s.n, s.ao, s.r, s.m)]; s.n = np.stack([-s.n[..., 1], s.n[..., 0], s.n[..., 2]], -1)
        if px and px != s.c.shape[0]: s.to(px)
        s.n = nrm(s.n)
    def to(s, N): s.c, s.n, s.ao, s.r, s.m = [resize(np.ascontiguousarray(x, F), N, N) for x in (s.c, s.n, s.ao, s.r, s.m)]; s.c = np.maximum(s.c, 0); s.n = nrm(s.n); return s
def grade(c, target, flatten=.7, sig=.12, con=1., sat=1.):
    """Same picture, mean colour = target (hex or linear rgb); flatten divides out blobs wider than sig of the tile so that repeats do not show."""
    t = hexl(target) if isinstance(target, str) else np.asarray(target, F); N = c.shape[0]; L = lum(c) + 1e-4
    if flatten: c = c * ((L.mean() / np.maximum(blur(L, sig * N), 1e-4)) ** flatten)[..., None]
    q = c / np.maximum(c.mean((0, 1), dtype=np.float64), 1e-4).astype(F); ql = (q @ LW)[..., None]; q = np.maximum(ql + (q - ql) * sat, 1e-3) ** con
    for _ in range(3): q = np.minimum(q / q.mean((0, 1), dtype=np.float64).astype(F), .97 / np.maximum(t, 1e-3))
    return (q * t).astype(F)
def rmap(r, mean, k=1., lo=.04): return np.clip(mean + (r - r.mean()) * k, lo, 1).astype(F)
NEUTRAL = '#cccccc'                                                              # 0.80 sRGB, the mean of every tintable set

# ---------- output
def measure(f):
    """Linear mean per channel of a packed sRGB colour map, decoded from its full-size level. The app divides tints by it, so it must be exact."""
    with tempfile.TemporaryDirectory(dir=CACHE) as t: subprocess.run([str(TOKTX.with_name('ktx')), 'extract', '--transcode', 'rgba8', '--level', '0', str(f), t + '/m.png'], check=True); return [round(float(x), 4) for x in s2l(np.asarray(Image.open(t + '/m.png').convert('RGB'), F) / 255).mean((0, 1), dtype=np.float64)]
def remeasure():
    for f in sorted(OUT.glob('*/set.json')):
        i = json.loads(f.read_text()); m = f.parent / 'color.ktx2'; a = measure(m) if m.exists() else [round(float(x), 4) for x in hexl(i['color'])]
        if a != i['avg']: print(f.parent.name, i['avg'], '->', a, flush=True); i['avg'] = a; t = f.with_name('.set.json'); t.write_text(json.dumps(i) + '\n'); os.replace(t, f)
def save(name, size_m, c=None, n=None, r=.5, ao=None, m=0., N=None, tint=False, enc=None, ormN=None, nN=None, ormE=False, ormL=1.5, **extra):
    d = OUT / name; d.mkdir(parents=True, exist_ok=True); info = dict(size_m=size_m, tintable=tint); made = {'set.json'}   # others are reading: a map is replaced by renaming, and dropped only at the end
    if n is not None:                                                             # very fine relief is less than one step of an 8-bit normal map and turns leathery: store it stronger, and set normalScale to undo it (not for the ground sets: the terrain packs those itself)
        q = float(np.sqrt((n[..., :2].astype(np.float64) ** 2).sum(-1).mean()))
        if 0 < q < .03 and not ormE: g = min(20, .09 / q); n = nscale(n, g); info['normalScale'] = round(1 / g, 3)
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        def put(k, a, kind, uastc):
            p = f'{tmp}/{k}.png'; Image.fromarray(np.clip(np.flipud(a) * 255 + .5 + dither(a.shape), 0, 255).astype(np.uint8)).save(p, compress_level=1)
            args = ['--t2', '--genmipmap', '--threads', '4', '--assign_oetf', 'srgb' if kind == 'c' else 'linear', '--assign_primaries', 'bt709' if kind == 'c' else 'none']
            if kind == 'n': args += ['--normalize']
            args += ['--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', {'n': '.3' if 'normalScale' in info else '2.0', 'c': '0.75', 'd': str(ormL)}[kind], '--zcmp', '18'] if uastc else ['--encode', 'etc1s', '--clevel', '2', '--qlevel', '220']
            subprocess.run([str(TOKTX), *args, str(d / f'.{k}.ktx2'), p], check=True, stdout=subprocess.DEVNULL); os.replace(d / f'.{k}.ktx2', d / f'{k}.ktx2'); made.add(f'{k}.ktx2')
        if c is not None: put('color', l2s(c), 'c', enc == 'u'); info['avg'] = measure(d / 'color.ktx2')
        if n is not None: put('normal', (nrm(resize(n, nN, nN)) if nN and nN != n.shape[0] else n) * .5 + .5, 'n', True)
        R = r if isinstance(r, np.ndarray) else None; M = m if isinstance(m, np.ndarray) else None
        if R is not None or ao is not None or M is not None:
            q = (R if R is not None else ao if ao is not None else M).shape[0]; f = lambda x, v: x if x is not None else np.full((q, q), v, F)
            o = np.stack([f(ao, 1), f(R, r if R is None else 0), f(M, m if M is None else 0)], -1); w = ormN or min(q, 1024); put('orm', np.clip(resize(o.astype(F), w, w), 0, 1), 'd', not ormE)
    info['rough'] = round(float(np.mean(r)), 3); info['metal'] = round(float(np.mean(m)), 3); info.update(extra)
    if 'avg' not in info: info['avg'] = [round(float(x), 4) for x in hexl(info['color'])]
    (d / '.set.json').write_text(json.dumps(info) + '\n'); os.replace(d / '.set.json', d / 'set.json'); [f.unlink() for f in d.iterdir() if f.name not in made]; kb = sum(f.stat().st_size for f in d.iterdir()) // 1024
    if PREVIEW and c is not None: prev(name, size_m, c, n if n is not None else flat(c.shape[0]), r)
    print(f'{name}: {size_m} m, {kb} KB', flush=True)
def dither(shape): return (np.random.default_rng(1).random(shape) - .5).astype(F) * .9
PREVIEW = os.environ.get('PREVIEW')                                              # folder for quick 2 x 2 tiled, side-lit pictures
def prev(name, size, c, n, r):
    N = c.shape[0]; L = nrm(np.array([[-.55, .55, .63]], F))[0]; sh = np.clip(n @ L, 0, 1) / .63; q = l2s(np.clip(c * sh[..., None], 0, 1)); q = (np.tile(q, (2, 2, 1)) * 255).astype(np.uint8)
    Image.fromarray(q).resize((768, 768), Image.LANCZOS).save(f'{PREVIEW}/{name}.jpg', quality=88); z = N // 3; Image.fromarray((l2s(np.clip(c * sh[..., None], 0, 1))[:z, :z] * 255).astype(np.uint8)).resize((768, 768), Image.BICUBIC).save(f'{PREVIEW}/{name}_z.jpg', quality=88)
def recipe(f): SETS[f.__name__] = f; return f
def photo(name, src, size, target, rough, N=2048, rot=False, nk=1., rk=1., flatten=.7, sig=.12, con=1., sat=1., aok=1., metal=0., enc=None, tint=False, **x):
    """The plain case: one photo set, graded."""
    s = Src(src, '2k' if N > 1024 else '1k', rot, N); c = grade(s.c, NEUTRAL if tint else target, flatten, sig, con, 0 if tint else sat)
    save(name, size, c, nscale(s.n, nk) if nk != 1 else s.n, rmap(s.r, rough, rk), np.clip(1 - (1 - s.ao) * aok, 0, 1), metal, tint=tint, enc=enc, **x)

# ---------- composers
def planks(N, size, rows, srcs, lengths=(1.1, 2.0), gap=.0012, bevel=.0015, depth=.0012, tone=.10, hue=.03, seed=1, joints=True, gapcol=.25, tilt=.15, nk=1.):
    """Boards laid along U, each cut from a random place in one of the source boards. srcs: [(Src, metres per source tile)], already graded alike."""
    assert N % rows == 0; r = np.random.default_rng(seed); px = size / N; H = N // rows; c = np.zeros((N, N, 3), F); n = np.zeros((N, N, 3), F); ro = np.zeros((N, N), F); ao = np.zeros((N, N), F); dist = np.full((N, N), 1., F); pid = np.zeros((N, N), np.int32)
    S = []
    for s, m in srcs: S.append(s.to(max(64, round(m / px))))
    k = 0; last = 0.
    for row in range(rows):
        if joints:
            m = max(1, round(size / r.uniform(*lengths))); w = r.uniform(.75, 1.25, m); cuts = np.round((np.cumsum(w) / w.sum()) * N).astype(int)
            for _ in range(20):
                off = r.uniform(0, 1)
                if abs((off - last + .5) % 1 - .5) > .12 / max(m, 1): break
            last = off; off = int(off * N); starts = [0, *cuts[:-1]]
        else: m = 1; starts, cuts, off = [0], [N], 0
        for a, b in zip(starts, cuts):
            s = S[r.integers(len(S))]; q = s.c.shape[0]; fx, fy = r.random() < .5, r.random() < .5; iy = (r.integers(q) + np.arange(H) * (-1 if fy else 1)) % q; ix = (r.integers(q) + np.arange(b - a) * (-1 if fx else 1)) % q
            jx = (np.arange(a, b) + off) % N; jy = np.arange(row * H, row * H + H); A = np.ix_(jy, jx); B = np.ix_(iy, ix)
            t = np.exp(r.normal(0, tone)) * np.exp(r.normal(0, hue) * np.array([.6, 0, -1.2], F)); c[A] = s.c[B] * t
            q3 = s.n[B] * np.array([-1 if fx else 1, -1 if fy else 1, 1], F); q3 = nscale(q3, nk); q3[..., 0] += np.radians(r.normal(0, tilt)); q3[..., 1] += np.radians(r.normal(0, tilt)); n[A] = q3; ro[A] = s.r[B] + r.normal(0, .02); ao[A] = s.ao[B]
            dy = np.minimum(np.arange(H) + .5, H - np.arange(H) - .5) * px; dx = np.minimum(np.arange(b - a) + .5, (b - a) - np.arange(b - a) - .5) * px if joints else np.full(b - a, 1.); dist[A] = np.minimum(dy[:, None], dx[None]); pid[A] = k; k += 1
    e = dist - gap / 2; h = np.where(e < 0, -depth, -depth * .5 * (1 - np.clip(e / max(bevel, 1e-6), 0, 1)) ** 2); h = blur(h.astype(F), .6); g = sstep(px * .6, -px * .4, e)
    c = c * (1 - g * (1 - gapcol))[..., None]; near = np.exp(-np.maximum(e, 0) / (bevel * 1.2 + px)); ao = ao * (1 - .55 * g) * (1 - .12 * near); return c, nmix(nrm(n), h2n(h, px)), np.clip(ro + .25 * g, 0, 1), ao, pid
def tiles(N, size, nx, ny, grout=.002, bond=0., edge=.0012, proud=.0009, tone=.012, tilt=.25, wave=.00006, waveL=.04, rough=.1, seed=1, corner=.001, hexa=False, grouttone=.80, chips=0., pool=0., handmade=0.):
    """Glazed tiles with grout. Returns neutral colour (mean not yet set), normal, rough, ao, and the grout mask."""
    r = np.random.default_rng(seed); u, v = grid(N); px = size / N; x, y = u * size, v * size; wob = handmade * (noise(N, 2, 24, seed + 5) * .5 + noise(N, 20, 90, seed + 6) * .5)
    if hexa:
        w = size / nx; h = size / ny; best = None                                 # nx columns, ny rows (even); centres offset by half on odd rows; slight vertical stretch closes the tile
        ry = np.floor(y / h)
        cand = []
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                q = ry + dy; o = np.where(q % 2 == 1, .5, 0.); p = np.floor(x / w - o) + dx; X = x - (p + o + .5) * w; Y = (y - (q + .5) * h) * (w * .8660254 / h); cand.append((np.maximum(np.maximum(abs(X), abs(X * .5 + Y * .8660254)), abs(X * .5 - Y * .8660254)), X, Y, (p % nx) + nx * (q % ny)))
        D = np.stack([a[0] for a in cand]); i = D.argmin(0); pick = lambda k: np.take_along_axis(np.stack([a[k] for a in cand]), i[None], 0)[0]; d = w / 2 - D.min(0); X, Y, idx = pick(1), pick(2), pick(3).astype(int); cnt = nx * ny; hw = hh = w / 2
    else:
        w, h = size / nx, size / ny; row = np.floor(y / h).astype(int); xs = x + (row % 2) * bond * w; col = np.floor(xs / w).astype(int); X = xs - (col + .5) * w; Y = y - (row + .5) * h; idx = (col % nx) + nx * row; cnt = nx * ny; hw, hh = w / 2, h / 2
        qx, qy = abs(X) - (hw - corner - grout / 2), abs(Y) - (hh - corner - grout / 2); d = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - corner) + grout / 2
    e = d - grout / 2 + wob                                                       # distance inside the tile's edge
    if chips: cn = noise(N, 30, 200, seed + 9); e = e - chips * np.clip(cn - 1.6, 0, 2) * np.exp(-np.maximum(e, 0) / .003)
    body = sstep(-px * .5, px * .7, e); top = 1 - (1 - np.clip(e / edge, 0, 1)) ** 2
    tx, ty, tt = [r.normal(0, 1, cnt).astype(F)[idx] for _ in range(3)]; big = noise(N, max(1, size / waveL / 2), size / waveL * 2, seed + 1, 0); ph = r.integers(0, N, (cnt, 2)); jj, ii = np.meshgrid(np.arange(N), np.arange(N)); und = big[(ii + ph[idx, 0]) % N, (jj + ph[idx, 1]) % N]
    ht = proud * top * body + (np.radians(tilt) * (tx * X + ty * Y) + wave * und) * body - .0004 * (1 - body) * (1 - np.exp(-np.maximum(-e, 0) / .001))
    gr = noise(N, 40, N // 3, seed + 2, .3); ht = ht + (1 - body) * gr * .00006; nn = h2n(ht.astype(F), px); t = np.exp(tone * tt) * (1 + pool * und * .5 - pool * .8 * np.exp(-np.maximum(e, 0) / .004))
    c = t * body + grouttone * (1 + .05 * gr) * (1 - body); ro = rough * body + .85 * (1 - body); ao = 1 - .35 * (1 - body) - .15 * np.exp(-np.maximum(e, 0) / .002) * body
    return np.repeat(c[..., None], 3, -1).astype(F), nn, ro.astype(F), ao.astype(F), 1 - body, idx
def cells(N, n, seed, jitter=.95):
    """Periodic Voronoi on an n x n jittered grid: F1, F2 (in cells) and the id of the nearest point."""
    r = np.random.default_rng(seed); P = .5 + (r.random((n, n, 2)) - .5) * jitter; u, v = grid(N); x, y = u * n, v * n; cx, cy = np.floor(x).astype(int), np.floor(y).astype(int); f1 = np.full((N, N), 9., F); f2 = f1.copy(); id_ = np.zeros((N, N), np.int32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            gx, gy = (cx + dx) % n, (cy + dy) % n; p = P[gy, gx]; d = np.hypot(cx + dx + p[..., 0] - x, cy + dy + p[..., 1] - y); k = gy * n + gx; new = d < f1; f2 = np.where(new, f1, np.minimum(f2, d)); id_ = np.where(new, k, id_); f1 = np.where(new, d, f1)
    return f1, f2, id_
exec((ROOT / 'assets-src/surfaces/recipes.py').read_text(), globals())
if __name__ == '__main__':
    if sys.argv[1:] == ['--measure']: remeasure(); sys.exit()
    names = sys.argv[1:] or list(SETS); CACHE.mkdir(parents=True, exist_ok=True)
    for n in names: SETS[n]()
