#!/usr/bin/env python3
"""Skies: Poly Haven "puresky" HDRIs -> public/assets/sky/<name>/{bg.webp, glow.webp, env.hdr, meta.json}. See the end for the table of skies.
  tools/run.sh cpu 5G python3 tools/make-sky.py [name ...]        then: node tools/index-assets.mjs
"""
import json, os, pathlib, subprocess, sys
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent; F = np.float32; LW = np.array([.2126, .7152, .0722], F)
def read_hdr(p):
    b = pathlib.Path(p).read_bytes(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); q = b[i:j].split(); H, W = int(q[1]), int(q[3]); a = np.frombuffer(b, np.uint8, offset=j + 1); o = np.empty((H, W, 4), np.uint8); k = 0
    if a[0] != 2 or a[1] != 2: return dec(a.reshape(H, W, 4))
    A = a.tobytes()
    for y in range(H):
        k += 4
        for c in range(4):
            x = 0; row = bytearray()
            while x < W:
                n = A[k]
                if n > 128: row += A[k + 1:k + 2] * (n - 128); x += n - 128; k += 2
                else: row += A[k + 1:k + 1 + n]; x += n; k += 1 + n
            o[y, :, c] = np.frombuffer(row, np.uint8)
    return dec(o)
def dec(o): return (o[..., :3].astype(F) + .5) * np.where(o[..., 3:] > 0, np.exp2(o[..., 3:].astype(F) - 136), 0).astype(F)
def write_hdr(p, a):
    m = np.maximum(a.max(-1), 1e-30); f, e = np.frexp(m); s = f * 256 / m; o = np.empty((*a.shape[:2], 4), np.uint8); o[..., :3] = np.clip(a * s[..., None], 0, 255); o[..., 3] = np.clip(e + 128, 0, 255); o[m < 1e-9] = 0
    pathlib.Path(p).write_bytes(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % a.shape[:2] + o.tobytes())
def lum(a): return a @ LW
def dirs(H, W):
    """Unit direction of every pixel, three.js equirectUv: u = atan2(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5, first row = up."""
    ph = ((np.arange(W) + .5) / W - .5) * 2 * np.pi; th = (.5 - (np.arange(H) + .5) / H) * np.pi; c = np.cos(th)[:, None]; return np.stack([c * np.cos(ph), np.broadcast_to(np.sin(th)[:, None], (H, W)), c * np.sin(ph)], -1).astype(F)
def omega(H, W): th = (.5 - (np.arange(H) + .5) / H) * np.pi; return (np.cos(th) * (np.pi / H) * (2 * np.pi / W)).astype(F)[:, None]
def fetch(name, res):
    p = ROOT / f'assets-src/cache/hdri/{name}/{name}_{res}.hdr'
    if not p.exists(): subprocess.run([sys.executable, str(ROOT / 'tools/polyhaven.py'), 'hdri', name, res], check=True, stdout=subprocess.DEVNULL)
    return p
def sun_of(a):
    """Direction of the brightest small spot (centroid of what is above a third of the peak near it)."""
    H, W = a.shape[:2]; L = lum(a); L = L * (np.arange(H)[:, None] < H * .53); D = dirs(H, W); y, x = np.unravel_index(L.argmax(), L.shape); w = np.where((D @ D[y, x] > np.cos(np.radians(3))) & (L > L.max() / 3), L, 0) * omega(H, W); d = (D * w[..., None]).sum((0, 1)); return d / np.linalg.norm(d)
def resize(a, h, w):
    f = lambda c: np.asarray(Image.fromarray(np.ascontiguousarray(c, F), 'F').resize((w, h), Image.BOX if a.shape[1] % w == 0 else Image.BILINEAR)); return np.stack([f(a[..., k]) for k in range(3)], -1)
def bspline(env, H, W):
    """What the shader sees: the small image through a cubic B-spline, at every pixel of an H x W picture (longitude wraps)."""
    h, w = env.shape[:2]
    def ax(n, m, wrap):
        x = (np.arange(n) + .5) / n * m - .5; i = np.floor(x).astype(int); t = (x - i).astype(F); q = np.stack([(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3]) / 6; j = np.stack([i - 1, i, i + 1, i + 2]); return q.astype(F), (j % m if wrap else np.clip(j, 0, m - 1))
    qy, jy = ax(H, h, False); qx, jx = ax(W, w, True); r = sum(env[jy[k]] * qy[k][:, None, None] for k in range(4)); return sum(r[:, jx[k]] * qx[k][None, :, None] for k in range(4))
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ring_blur(row, sig):
    n = len(row); g = np.exp(-2 * (np.pi * np.fft.rfftfreq(n) * sig * n / 360) ** 2); return np.fft.irfft(np.fft.rfft(row, axis=0) * g[:, None], n, axis=0).astype(F)
def sh9(env, om):
    """Coefficients for THREE.LightProbe.sh (SphericalHarmonics3): radiance projected on the basis; getIrradianceAt() then gives irradiance."""
    D = dirs(*env.shape[:2]); x, y, z = D[..., 0], D[..., 1], D[..., 2]; B = [np.full_like(x, .282095), .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)]; return [[float(v) for v in (env * (b * om)[..., None]).sum((0, 1))] for b in B]
SKY = {
 # name: source, sky irradiance on level ground (no sun), sun illuminance facing it, sun colour, then grading: lift (raises the sun a little), sat, tint, cap
 'clear_morning': dict(src='table_mountain_1_puresky', sky=.62, sun=2.9, color=[1, .86, .68], lift=.88),
 'clear_noon': dict(src='kloofendal_48d_partly_cloudy_puresky', sky=1.0, sun=4.5, color=[1, .955, .89]),
 'clear_golden': dict(src='table_mountain_2_puresky', sky=.32, sun=1.2, color=[1, .66, .36], tint=[1.13, 1, .80]),
 'clear_dusk': dict(src='rosendal_park_sunset_puresky', sky=.05, sun=0, color=[1, .6, .4], sat=1.35, exp=13.),
 'clear_night': dict(src='kloppenheim_02_puresky', sky=.0022, sun=.0030, color=[.80, .90, 1], tint=[.62, .84, 1.30], range=4, exp=55.),
 'overcast_day': dict(src='overcast_soil_puresky', sky=.60, sun=0, color=[1, 1, 1], tint=[.97, 1, 1.05]),
 'overcast_dusk': dict(src='kloofendal_overcast_puresky', sky=.032, sun=0, color=[1, .8, .7], tint=[.80, .91, 1.18], exp=20.),
 'overcast_night': dict(src='mud_road_puresky', sky=.0022, sun=0, color=[1, 1, 1], tint=[.66, .88, 1.22], exp=110.),
 'winter_noon': dict(src='qwantani_late_afternoon_puresky', sky=.62, sun=2.5, color=[1, .90, .76], tint=[.96, 1, 1.05], sat=.92),
}
def make(name, src, sky, sun, color, lift=None, sat=1., tint=(1, 1, 1), range=2.5, res='8k', exp=None):
    a = read_hdr(fetch(src, res)); H, W = a.shape[:2]; h, w = 256, 512
    if lift:                                                                      # el' = 90 (el/90)^lift: moves the sun up by a few degrees, unnoticeable in clouds
        el = (.5 - (np.arange(H // 2) + .5) / H) * 180; y = (.5 - 90 * (el / 90) ** (1 / lift) / 180) * H - .5; i = np.clip(np.floor(y).astype(int), 0, H - 2); t = (y - i)[:, None, None].astype(F); a = np.concatenate([a[i] * (1 - t) + a[i + 1] * t, a[H // 2:]])
    a = a * np.asarray(tint, F); L = lum(a)[..., None]; a = np.maximum(L + (a - L) * sat, 0); D = dirs(H, W); om = omega(H, W); d = sun_of(a); el = np.degrees(np.arcsin(d[1])); ca = D @ d; has = sun > 0
    # --- lower half: the horizon's own colour, blurred ever more along the azimuth, dimming a little to the nadir
    hz = a[int(H * (.5 - 2.2 / 180)):int(H * (.5 - .7 / 180))].mean(0); hz = np.minimum(hz, np.median(lum(hz)) * 3 * hz / np.maximum(lum(hz)[:, None], 1e-9)); base = hz.mean(0)
    dep = (np.arange(H) + .5) / H * 180 - 90; rows = [(q, ring_blur(hz, s)) for q, s in ((-1, 3), (4, 10), (12, 25), (30, 60))]; low = np.zeros_like(a)
    for (q0, r0), (q1, r1) in zip(rows, rows[1:]): m = (dep >= q0) & (dep < q1); t = smooth(q0, q1, dep[m])[:, None, None]; low[m] = r0[None] * (1 - t) + r1[None] * t
    low[dep >= 30] = rows[-1][1]; low *= (1 - .65 * smooth(0, 50, dep))[:, None, None].astype(F); k = smooth(-1.2, -.1, dep)[:, None, None].astype(F); a = a * (1 - k) + low * k
    # --- take the sun out: nothing within 9 degrees may be brighter than the glow at its own rim
    lit = lum(a); up = np.clip(D[..., 1], 0, 1); no = a
    if has:
        g = lambda r: np.median(a[(ca < np.cos(np.radians(r - .25))) & (ca > np.cos(np.radians(r + .25)))], 0)
        rim = g(3.0); far = g(8.0); ang = np.degrees(np.arccos(np.clip(ca, -1, 1))); lim = lum(rim) * (1 + .6 * smooth(3, 0, ang)); f = np.where(ang < 9, np.minimum(1, np.maximum(lim, 0) / np.maximum(lit, 1e-9)), 1); f = np.where((ang < 9) & (ang > 3), 1 - (1 - f) * smooth(9, 5, ang), f)
        c = rim / lum(rim); m = smooth(3.4, 2.2, ang)[..., None]; no = a * f[..., None]; no = no * (1 - m) + (lum(no)[..., None] * c) * m
    E = float((lum(no) * up * om).sum()); S = float(((lit - lum(no)) * om * (ca > .98)).sum()); k = sky / E; a = a * k; no = no * k
    env = resize(no, h, w); D2 = dirs(h, w); om2 = omega(h, w); fix = sky / float((lum(env) * np.clip(D2[..., 1], 0, 1) * om2).sum()); env *= fix; a *= fix
    env = np.maximum(env * (1 + (np.random.default_rng(1).random(env.shape) - .5).astype(F) / 256), 0); out = ROOT / 'public/assets/sky' / name; out.mkdir(parents=True, exist_ok=True)
    write_hdr(out / '.env.hdr', env); env = read_hdr(out / '.env.hdr')
    # --- background detail: log2(picture / smooth picture) of the upper half; flat sky is exactly mid grey, so 8 bits do not band
    BW, BH = 6144, 1536; full = resize(a[:H // 2], BH, BW); full = np.maximum(full, 0); smth = bspline(env, 2 * BH, BW)[:BH]; q = np.log2(np.maximum(full, 1e-9) / np.maximum(smth, 1e-9)); el2 = (1 - (np.arange(BH) + .5) / BH) * 90; q *= smooth(0, 1.5, el2)[:, None, None]
    g8 = np.clip(128 + np.maximum(q, -2) / range * 127, 0, 255); Image.fromarray((g8 + .5).astype(np.uint8)).save(out / '.bg.webp', quality=94, method=6)
    irr = lambda n: [float(v) for v in (env * (np.clip(D2 @ np.asarray(n, F), 0, 1) * om2 * (D2[..., 1] > 0 if n[1] == 0 else 1))[..., None]).sum((0, 1))]
    tot = sky + sun * d[1]; r5 = lambda v: [r5(x) for x in v] if isinstance(v, (list, np.ndarray)) else float(f'{v:.5g}')
    meta = dict(name=name, source=src, sun=dict(dir=r5(d.tolist()), elevation_deg=r5(float(el)), azimuth_deg=r5(float(np.degrees(np.arctan2(d[0], -d[2])) % 360)), color=color, lux_rel=sun), sky_sh=r5(sh9(env, om2)), irr=dict(up=r5(irr([0, 1, 0])), north=r5(irr([0, 0, -1])), east=r5(irr([1, 0, 0])), south=r5(irr([0, 0, 1])), west=r5(irr([-1, 0, 0])), down=r5(irr([0, -1, 0]))),
        horizon=r5([float(v) for v in env[124:128].mean((0, 1))]), exposure_hint=exp or r5(float(1.1 * np.pi / 4.35 * (4.35 / tot) ** (.88 if tot > .1 else .88 - .05 * np.log10(.1 / tot)))), bg_scale=1.0, bg_range=range, sun_measured=r5(S * k * fix))
    (out / '.meta.json').write_text(json.dumps(meta, indent=1) + '\n'); [os.replace(out / f'.{f}', out / f) for f in ('env.hdr', 'bg.webp', 'meta.json')];   # together, by renaming: others are reading
    mc = (a * (ca > np.cos(np.radians(.35)))[..., None]).sum((0, 1)); print(f"{name:15s} el {el:5.1f} az {meta['sun']['azimuth_deg']:6.1f}  sun measured {S * k * fix:.3g} set {sun}  disc colour {np.round(mc / mc.max(), 2)}  up {np.round(meta['irr']['up'], 3)}  exp {meta['exposure_hint']}  bg {(out / 'bg.webp').stat().st_size // 1024} KB env {(out / 'env.hdr').stat().st_size // 1024} KB  clipped {float((abs(q) > range).mean()):.5f}", flush=True)
if __name__ == '__main__':
    for n in sys.argv[1:] or SKY: make(n, **SKY[n])
