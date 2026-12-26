#!/usr/bin/env python3
"""Measured ground instead of invented: public elevation data and aerial photographs -> the web files of a place.
  survey.py <name> --pad      prints the measured heights that the level block under the house replaces, for the building plans: copy them into YARD in src/plans/land.ts whenever the data, the house's place or its level change
  survey.py <name> [--look]   cache/<name>/{site.json,near.npy,far.npy,naip.png,naipfar.png} -> public/assets/world/
    <name>.rlf        1025 points, 12 m: the land from 768 m outwards; extra plane 0 = cover (0..0.5 woods, 1 water)
    <name>_near.rlf   1025 points, 1.5 m: the land up to 768 m; extra plane 0 = cover
    <name>_shade.ktx2 1024: normal x, normal z, open sky, cover
Where the place is stays in site.json, which is not in the repository: lat, lon of a mark, the house east and north of it (m), bearing of the house's front, level of its floor pad (m), and the boxes (west, south, east, north) of the data.
The land is turned so that the house's front, +z, looks along the bearing."""
import sys, json, math, gzip, struct, subprocess, numpy as np
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2]; name = sys.argv[1]; C = R / 'assets-src/cache' / name; O = R / 'public/assets/world'; S = json.loads((C / 'site.json').read_text()); Image.MAX_IMAGE_PIXELS = None
KN, KE = 110940.0, 111320.0 * math.cos(math.radians(S['lat'])); t = math.radians(S['bearing']); Z = (math.sin(t), math.cos(t)); X = (-math.cos(t), math.sin(t)) # east, north of +z and +x
def grid(a, box, x, z):
    """Samples a north-up picture (row 0 at the north) at points of the turned land."""
    H, W = a.shape[:2]; e = S['east'] + x * X[0] + z * Z[0]; n = S['north'] + x * X[1] + z * Z[1]; lon, lat = S['lon'] + e / KE, S['lat'] + n / KN
    u = np.clip((lon - box[0]) / (box[2] - box[0]) * W - .5, 0, W - 1.001); v = np.clip((box[3] - lat) / (box[3] - box[1]) * H - .5, 0, H - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
    return (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
def inside(box, x, z, edge):
    e = S['east'] + x * X[0] + z * Z[0]; n = S['north'] + x * X[1] + z * Z[1]; lon, lat = S['lon'] + e / KE, S['lat'] + n / KN
    d = np.minimum(np.minimum(lon - box[0], box[2] - lon) * KE, np.minimum(lat - box[1], box[3] - lat) * KN); return np.clip(d / edge, 0, 1)
def blur(a, r):
    for ax in (0, 1):
        k = np.arange(-3 * r, 3 * r + 1); w = np.exp(-k * k / (2 * r * r)); w /= w.sum(); p = np.pad(a, [(3 * r, 3 * r) if q == ax else (0, 0) for q in (0, 1)], 'edge'); a = np.apply_along_axis(lambda v: np.convolve(v, w, 'valid'), ax, p)
    return a
def cover(file, r, land):
    """What grows there, 0..0.5 = woodland from none to closed (crowns are dark and green from above, grass and roads bright), 1 = water (measured ground is dead level only there)."""
    c = np.asarray(Image.open(C / file).convert('RGB'), np.float32); c = np.dstack([blur(c[..., i], r) for i in range(3)]); l = c @ np.array([.3, .59, .11], np.float32); w = np.clip(((c[..., 1] - c[..., 0]) / (c[..., 1] + c[..., 0] + 1) * 600 + 128 - l) / 40, 0, 1) * .5
    flat = np.ones(land.shape, bool)
    for a in (0, 1):
        for d in (-2, -1, 1, 2): flat &= np.abs(np.roll(land, d, a) - land) < .004
    m = np.asarray(Image.fromarray((flat * 255).astype(np.uint8)).resize((w.shape[1], w.shape[0]), Image.BILINEAR), np.float32) / 255; return np.where(m > .5, 1, w).astype(np.float32)
near, far = np.load(C / 'near.npy').astype(np.float64), np.load(C / 'far.npy').astype(np.float64); wn, wf = cover('naip.png', 2, near), cover('naipfar.png', 1, far)
def heights(n, cell):
    c = (n - 1) / 2; q = (np.arange(n) - c) * cell; x, z = np.meshgrid(q, q); k = inside(S['near'], x, z, 300.0); k = k * k * (3 - 2 * k)
    h = grid(far, S['far'], x, z) * (1 - k) + grid(near, S['near'], x, z) * k; w = grid(wf, S['far'], x, z) * (1 - k) + grid(wn, S['near'], x, z) * k; m = c.__int__()
    if '--pad' in sys.argv: print(json.dumps([round(float(v), 2) for v in (h[m - 3:m + 5, m - 3:m + 5] - S['level']).ravel()])); sys.exit()
    h[m - 3:m + 5, m - 3:m + 5] = S['level'] if cell < 3 else h[m - 3:m + 5, m - 3:m + 5]
    if cell >= 3: h[m - 2:m + 4, m - 2:m + 4] = S['level'] # the loader calls the middle 0: it is the floor pad there (hidden under it)
    return h - S['level'], w
def rlf(file, h, cell, extra):
    n = len(h); lo, step = float(h.min()), float(np.ptp(h) / 65535); q = np.round((h - lo) / step).astype(np.int64); d = np.diff(q, axis=1, prepend=0) & 65535; raw = struct.pack('<4sIfffI', b'RLF1', n, cell, lo, step, len(extra)) + (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes()
    for e in extra: raw += (np.diff((np.round(np.clip(e, 0, 1) * 15) * 17).astype(np.int64), axis=1, prepend=0) & 255).astype(np.uint8).tobytes()
    z = gzip.compress(raw, 9, mtime=0); (O / file).write_bytes(z); print(file, '%.2f MB' % (len(z) / 1e6), 'heights %.1f to %.1f' % (h.min(), h.max()))
def picture(h, w, cell, file):
    sea = w > .75; w = np.where(sea, 0, w * 2)
    gz, gx = np.gradient(h * 1.6, cell); k = 1 / np.sqrt(gx ** 2 + gz ** 2 + 1); l = np.clip((-gx * k * -.55 + k * .6 + -gz * k * -.55), 0, 1); im = np.dstack([l * (1.05 - .55 * w), l * (1.0 - .35 * w), l * (.75 - .4 * w)]); im[sea] = (.1, .2, .4); p = Image.fromarray((np.clip(im, 0, 1) ** (1 / 1.8) * 255).astype(np.uint8)); (R / 'shots').mkdir(exist_ok=True); p.save(R / 'shots' / file)
hn, wn1 = heights(1025, 1.5); hf, wf1 = heights(1025, 12.0); picture(hn, wn1, 1.5, f'relief_{name}_near.png'); picture(hf, wf1, 12.0, f'relief_{name}.png')
if '--look' in sys.argv: sys.exit()
rlf(f'{name}_near.rlf', hn, 1.5, [wn1]); rlf(f'{name}.rlf', hf, 12.0, [wf1])
f = hf[:1024, :1024]; gz, gx = np.gradient(f, 12.0); k = 1 / np.sqrt(gx ** 2 + gz ** 2 + 1); sky = np.zeros_like(f)
for a in range(16):
    dx, dz = math.cos(a * math.pi / 8), math.sin(a * math.pi / 8); top = np.zeros_like(f)
    for s in (1, 2, 3, 5, 8, 13, 21, 34, 55): i, j = round(dx * s), round(dz * s); d = math.hypot(i, j) * 12; q = np.pad(f, 60, 'edge')[60 + j:60 + j + 1024, 60 + i:60 + i + 1024]; top = np.maximum(top, (q - f) / d)
    sky += 1 - np.sin(np.arctan(top)) ** 2
u8 = lambda v: np.round(np.clip(v, 0, 1) * 255).astype(np.uint8); p = C / 'shade.png'; Image.fromarray(np.dstack([u8(-gx * k * .5 + .5), u8(-gz * k * .5 + .5), u8(sky / 16), u8(wf1[:1024, :1024])]), 'RGBA').save(p)
subprocess.run([str(Path.home() / '.local/opt/ktx-4.4.2/bin/toktx'), '--t2', '--genmipmap', '--assign_oetf', 'linear', '--assign_primaries', 'none', '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '1.5', '--zcmp', '15', '--threads', '2', str(O / f'{name}_shade.ktx2'), str(p)], check=True); p.unlink(); print('shade %.2f MB' % ((O / f'{name}_shade.ktx2').stat().st_size / 1e6))
