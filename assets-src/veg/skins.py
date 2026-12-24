#!/usr/bin/env python3
"""Procedural tileable skins (colour + height -> normal, occlusion):   skins.py [name ...]   -> tex/bark_<name>_{color,nrm}.ktx2.  Row 0 is v = 0; u runs around the stem, v up."""
import sys, numpy as np
from atlas import save_ktx, u8, half, enc; from veglib import OUT, lerp, smooth
def noise(s, fx, fy, seed, oct=1.0, sharp=2):
    """periodic noise of about unit range, features fx, fy per tile"""
    r = np.random.default_rng(seed); w = np.fft.rfft2(r.normal(size=(s, s))); y = np.fft.fftfreq(s) * s; x = np.fft.rfftfreq(s) * s; k = np.sqrt((x[None] / fx) ** 2 + (y[:, None] / fy) ** 2); f = np.exp(-k ** sharp) if not oct else 1 / (1 + k ** (2.2 / oct)); f[0, 0] = 0; n = np.fft.irfft2(w * f, s=(s, s)); return n / (n.std() * 2.2)
def grid(s): v, u = np.mgrid[0:s, 0:s] / s; return u, v
def mixc(a, b, t): return np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
def wrapd(a, b): d = np.abs(a - b); return np.minimum(d, 1 - d)
def sd(a, b): return (a - b + .5) % 1 - .5
def aspen(s=1024):
    r = np.random.default_rng(3); u, v = grid(s); n1, n2, n3 = noise(s, 3, 5, 1), noise(s, 5, 60, 2, 0), noise(s, 90, 90, 3); c = mixc((.50, .475, .36), (.60, .58, .50), np.clip(.5 + .5 * n1, 0, 1)) * (1 + .07 * n2 + .08 * n3)[..., None]; c = mixc(c, (.33, .36, .20), np.clip(noise(s, 4, 3, 4) * .5 - .08, 0, .45)); h = .0006 * n2 + .0006 * n3; dark = np.zeros((s, s))
    for _ in range(260): a, b, w, t = r.random(), r.random(), r.uniform(.004, .022), r.uniform(.0008, .0022); dark = np.maximum(dark, np.clip(1.4 - np.hypot(sd(u, a) / w, sd(v, b) / t), 0, 1) * r.uniform(.4, .9))
    for _ in range(9):
        a, b, w = r.random(), r.random(), r.uniform(.022, .05); x, y = sd(u, a) / w, sd(v, b) / (w * .62); q = np.hypot(x, y + .15 * n3); eye = np.clip((1 - q) * 5, 0, 1); brow = np.clip(1 - np.abs(y - .9 + .55 * x ** 2 + .1 * n3) * 3.4, 0, 1) * np.clip(1.9 - np.abs(x), 0, 1); dark = np.maximum(dark, np.maximum(eye * (.75 + .3 * n2), brow)); h += .006 * np.exp(-(q / 1.5) ** 2) - .004 * eye
    for _ in range(5): a, b = r.random(), r.random(); x, y = sd(u, a) / r.uniform(.06, .16), sd(v, b) / r.uniform(.008, .02); dark = np.maximum(dark, np.clip((1.1 - np.hypot(x, y) + .5 * n3 + .3 * n1) * 2, 0, 1) * .85)
    return mixc(c, (.035, .032, .028), np.clip(dark, 0, 1)), h - .0015 * dark, (1.0, 1.0)
def fibres(s, seed, cols, amp, m=(.6, 1.0), fx=26, fy=1.6):
    n = noise(s, fx, fy, seed, 0) + .55 * noise(s, fx * 2.4, fy * 2.2, seed + 1, 0) + .3 * noise(s, 120, 30, seed + 2); t = np.clip(.5 + .42 * n, 0, 1); c = mixc(cols[0], cols[1], t); c = mixc(c, cols[2], np.clip(noise(s, 6, 3, seed + 3) * .7, 0, 1)); return c * (.6 + .5 * t)[..., None], amp * n, m
def juniper(s=512): return fibres(s, 11, ((.055, .038, .027), (.21, .165, .125), (.23, .19, .155)), .008, (.5, .8))
def manzanita(s=256): n = noise(s, 5, 3, 21); return mixc((.13, .036, .020), (.20, .075, .040), np.clip(.5 + .5 * n, 0, 1)) * (1 + .1 * noise(s, 60, 14, 22))[..., None], .0012 * n, (.2, .3)
def cattail(s=128): n = noise(s, 40, 40, 31); return np.array((.085, .042, .018)) * (1 + .22 * n)[..., None], .001 * n, (.08, .1)
def joshua(s=512):
    """old leaf bases: grey-brown shingles pointing down, dark gaps"""
    u, v = grid(s); h = np.zeros((s, s)); r = np.random.default_rng(41); n = noise(s, 30, 8, 42); NX, NY = 16, 12
    for j in range(NY):
        for i in range(NX):
            a = (i + .5 * (j % 2) + r.uniform(-.2, .2)) / NX; b = (j + r.uniform(-.2, .2)) / NY; x = sd(u, a) * NX; y = sd(v, b) * NY; w = np.clip(.62 - .30 * np.clip(-y, 0, 2) / 1.4, .04, 1); k = np.clip((w - np.abs(x)) * 5, 0, 1) * np.clip((y + 1.7) * 4, 0, 1) * np.clip((.55 - y) * 3, 0, 1); h = np.maximum(h, k * (1.05 - .35 * y + .25 * r.random()) / 1.6)
    c = mixc((.050, .038, .027), (.265, .22, .155), np.clip(h * 1.1 + .16 * n, 0, 1)); return c * (1 + .2 * n)[..., None], .022 * h + .001 * n, (.9, .9)
def ribskin(s, seed, green, areoles, spine, L, W, dark=.55, fan=9, ln=.018):
    """one rib wide (u 0 valley, .5 crest); woolly areoles with spines along the crest"""
    u, v = grid(s); n = noise(s, 3, 6, seed); m = noise(s, 40, 40 * L / W, seed + 1); cr = np.sin(np.pi * u); c = np.asarray(green) * (1 + .14 * n + .06 * m)[..., None] * lerp(dark, 1.08, cr ** 1.2)[..., None]; c = mixc(c, (.17, .16, .075), np.clip(n * .35 - .05, 0, .35)); h = .0004 * m; r = np.random.default_rng(seed); X, Y = (u - .5) * W, v * L; sp = np.zeros((s, s)); wool = np.zeros((s, s))
    for j in range(areoles):
        y0 = (j + .5) / areoles * L; dy = (Y - y0 + L / 2) % L - L / 2; wool = np.maximum(wool, np.clip((1 - np.hypot(X / .0052, dy / .0068)) * 3, 0, 1))
        for q in range(fan): a = q / fan * 6.283 + r.uniform(-.3, .3); l = ln * r.uniform(.7, 1.2); d = X * np.cos(a) + dy * np.sin(a); e = np.abs(-X * np.sin(a) + dy * np.cos(a)); sp = np.maximum(sp, np.clip((.0011 * (1.3 - d / l) - e) / .0005, 0, 1) * (d > 0) * (d < l))
    c = mixc(c, (.23, .19, .13), wool * .8); c = mixc(c, spine, sp * .9); return c, h + .0025 * wool + .0012 * sp, (W, L)
def saguaro(s=512): return ribskin(s, 51, (.088, .125, .048), 14, (.36, .31, .23), .40, .10)
def barrel(s=512): return ribskin(s, 61, (.085, .125, .046), 8, (.44, .22, .12), .20, .075, .5, 10, .030)
def pear(s=512):
    u, v = grid(s); n = noise(s, 4, 4, 71); m = noise(s, 60, 60, 72); c = np.array((.125, .165, .068)) * (1 + .15 * n + .05 * m)[..., None]; r = np.random.default_rng(73); W = .16; sp = np.zeros((s, s)); wool = sp.copy(); N = 6
    for j in range(N):
        for i in range(N):
            a, b = (i + .5 * (j % 2) + r.uniform(-.1, .1)) / N, (j + r.uniform(-.1, .1)) / N; X, Y = sd(u, a) * W, sd(v, b) * W; wool = np.maximum(wool, np.clip((1 - np.hypot(X, Y) / .0026) * 3, 0, 1))
            for q in range(4): t = r.uniform(-2.8, -.3) if q < 3 else r.uniform(0, 6.28); l = r.uniform(.010, .021); d = X * np.cos(t) + Y * np.sin(t); e = np.abs(-X * np.sin(t) + Y * np.cos(t)); sp = np.maximum(sp, np.clip((.0008 * (1.3 - d / l) - e) / .0004, 0, 1) * (d > 0) * (d < l))
    return mixc(mixc(c, (.20, .13, .06), wool), (.55, .50, .40), sp * .9), .0006 * n + .0012 * wool, (W, W)
ALL = dict(aspen=aspen, juniper=juniper, manzanita=manzanita, cattail=cattail, joshua=joshua, saguaro=saguaro, barrel=barrel, pear=pear)
def chain(a):
    L = [a]
    while L[-1].shape[0] > 1: L.append(half(L[-1]))
    return L
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL:
        c, h, (w, l) = ALL[n](); s = len(h); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * w / s); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * l / s); k = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); b = h.copy()
        for _ in range(4): b = (b + np.roll(b, 3, 0) + np.roll(b, -3, 0) + np.roll(b, 3, 1) + np.roll(b, -3, 1)) / 5
        ao = np.clip(1 - np.clip(b - h, 0, None) / max(1e-6, 2.2 * np.abs(b - h).std() * 2.2), .35, 1); nr = np.dstack([-gx * k * .5 + .5, -gy * k * .5 + .5, ao])
        print(n, 'mean', c.mean((0, 1)).round(3), 'color %.2f' % save_ktx([u8(enc(np.clip(x, 0, 1))) for x in chain(c)], OUT / f'tex/bark_{n}_color.ktx2', True, False, 220), 'nrm %.2f' % save_ktx([u8(x) for x in chain(nr)], OUT / f'tex/bark_{n}_nrm.ktx2', False, True, rdo=2), flush=True)
    from PIL import Image
    ims = [Image.fromarray(u8(enc(np.clip(ALL[n]()[0], 0, 1)))[::-1]).resize((300, 300)) for n in (sys.argv[1:] or ALL)]; W = Image.new('RGB', (1200, 600)); [W.paste(i, (300 * (k % 4), 300 * (k // 4))) for k, i in enumerate(ims[:8])]; W.save('shots/veg/skins.png')
