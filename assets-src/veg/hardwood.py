#!/usr/bin/env python3
"""Trees of the Ozark woods, on the leaf atlases that exist: tall oaks and hickories grown close together (a long clean bole, a high narrow crown), an understorey tree in tiers (dogwood), eastern red cedar.
   hardwood.py hardwood_a redcedar_a ... | all"""
import sys
from plants import *
W = ['ozark', 'buffalo']
def leafmat(bare, rgb): return dict(trans=.1, normal=.6, edge=.12, rough=.9) if bare else dict(trans=.85, normal=.9, edge=.3, rough=.66, shade=.05, rgb=rgb)
def segs(S, C, k, r0, n1=.11, n2=.035):
    """the bole on its own, so that it stays upright at every level of detail; the limb that carries on starts inside it"""
    P, R, _ = C[0]; C[:1] = [(P[:k], R[:k], 0), (np.r_[[P[k - 1] - V(0, r0, 0)], P[k - 1:]], np.r_[R[k - 1] * .85, R[k - 1:]], 1)]
    for P, R, limb in C:
        if len(P) < 2: continue
        bole = limb == 0 and P[0][1] < 0; R = R * (1 + .42 * np.exp(-np.clip(P[:, 1] + .1, 0, 9) / (r0 * 1.5))) if bole else R; fl = .10 * (1 - np.sqrt(np.clip(R / r0, 0, 1))) ** 1.5; S.seg.append((P, R, R[-1], 0 if bole else 1 if R[0] > n1 else 2 if R[0] > n2 else 3, fl[0], fl[-1], (limb * .618) % 1))
def hardwood(name, seed, H, Rm, r0, clear, bare=False, nl=5, nt=1000, sz=1.5, na=3200, rgb=(1.0, .97, .80, .2), low_=.0):
    rng = RNG(seed); f = rng.uniform(0, 6.28, 6); A = []; y0 = H * (clear + 1) / 2 * 1.02; hy = H * (1 - clear) / 2
    while len(A) < na:   # an uneven dome, broadest above its middle; neighbours have taken the light below
        d = norm(rng.normal(size=3)); az = np.arctan2(d[2], d[0]); lump = 1 + .13 * np.sin(2 * az + f[0]) + .10 * np.sin(5 * az + f[1] + 2 * d[1]) + .10 * np.sin(7 * d[1] + f[2] + 2 * az); q = d * rng.random() ** .28 * lump; y = y0 + q[1] * hy; w = Rm * np.interp((y - H * clear) / (H * (1 - clear)), [0, .3, .62, 1], [.62, .95, 1.0, .62]); A.append(V(q[0] * w, y, q[2] * w))
    A = np.array(A); hol = [V(np.cos(a) * Rm * .85, lerp(H * (clear + .05), H * .97, h), np.sin(a) * Rm * .85) for a, h in zip(rng.uniform(0, 6.28) + np.arange(8) * 2.4, (np.arange(8) + rng.random(8)) / 8)]; A = A[np.min([((A - c) ** 2).sum(1) / (Rm * w) ** 2 for c, w in zip(hol, rng.uniform(.34, .52, 8))], 0) > 1]   # gaps through which the sky shows: the crown is lobes of leaves on limbs, not a ball
    ax, az = rng.uniform(0, 6.28, 2); hb = H * clear * .94; kb = 9; tr = [V(.16 * np.sin(y * .33 + ax) - .16 * np.sin(ax), y, .14 * np.sin(y * .27 + az) - .14 * np.sin(az)) for y in np.linspace(-.3, hb, kb)]; step = H * .025; limbs = []; a0 = rng.uniform(0, 6.28)
    for i in range(nl):   # limbs reach up for the light; one carries on as the stem
        a = a0 + i * 6.283 / (nl - 1) + rng.normal(0, .25); lead = i == nl - 1; e = np.radians(82 if lead else rng.uniform(42, 66)); k = kb - 1 if lead or i % 2 == 0 else kb - 2; q = tr[k]; L = []
        for j in range(int(H * (.30 if lead else .15) / step)): e2 = e + .03 * j + rng.normal(0, .08); a += rng.normal(0, .12); q = q + V(np.cos(a) * np.cos(e2), np.sin(e2), np.sin(a) * np.cos(e2)) * step; L.append(q)
        limbs.append((k, L))
    C, T = colony(rng, A, tr, step, H * .25, H * .025, r0=r0, r_tip=.009, limbs=limbs, wob=.20); S = Skel(rng); print(name, 'tips', len(T), 'used', min(nt, len(T))); segs(S, C, kb, r0)
    c = V(0, y0 - hy * .6, 0); rng.shuffle(T)
    for i in range(7):   # short dead stubs and a few leafy shoots on the bole
        y = lerp(H * .16, hb * .95, (i + rng.random()) / 7); a = rng.uniform(0, 6.28); d = V(np.cos(a), rng.uniform(.0, .6), np.sin(a)); p = np.array([np.interp(y, [t[1] for t in tr], [t[k] for t in tr]) for k in range(3)]); l = rng.uniform(.3, 1.3); Q = curve(p + d * r0 * .5, d, l, 3, bend=(0, .2, 0), wob=.12, rng=rng); S.seg.append((Q, np.array([.036, .03, .02, .012]), .012, 2, 0, .03, rng.random()))
        if l > .8: S.tips.append((Q[-1], norm(Q[-1] - Q[0]), .7, .05, .3))
    for p, d in T[:nt]: S.tips.append((p, norm(d + norm(p - c) * .55 + rng.normal(0, .35, 3)), rng.uniform(.8, 1.25), .09, (np.arctan2(p[2], p[0]) / 6.283) % 1))
    dress(name, S, 'oak', 'veg_bark_oak', sz if not bare else sz * .95, W, .30, leafmat(bare, list(rgb)), bare, keep=.85 if not bare else .60, k1=.27, k2=.085, minr=(.030, .060, .11), sides=(10, 6, 4, 3), vs=2.0, ut=1.0, g2=.66, dist=5.5, floor=.32)
def tiers(name, seed, H, Rm, r0, bare=False, nt=420, sz=1.05, rgb=(1.12, 1.10, .82, .2)):
    """dogwood, redbud: a leaning stem that forks low, its branches laid out flat in tiers"""
    rng = RNG(seed); A = []; ys = np.linspace(.42, .97, 5) * H; off = rng.uniform(-.35, .35, (5, 2)) * Rm
    while len(A) < 620: k = rng.integers(5); p, _ = disc(rng, Rm * (1.0, .98, .85, .66, .4)[k]); A.append(p + V(off[k][0], ys[k] + rng.normal(0, .10) - .05 * np.hypot(p[0], p[2]), off[k][1]))
    ln = rng.uniform(-.10, .10, 2); tr = [V(ln[0] * y, y, ln[1] * y) for y in np.linspace(-.2, H * .30, 5)]; step = H * .045; limbs = []; a0 = rng.uniform(0, 6.28)
    for i in range(4):
        a = a0 + i * 1.571 + rng.normal(0, .3); e = np.radians(80 if i == 3 else rng.uniform(38, 58)); k = 4 - i % 2; q = tr[k]; L = []
        for j in range(5 if i < 3 else 8): e2 = e - .05 * j * (i < 3) + rng.normal(0, .08); q = q + V(np.cos(a) * np.cos(e2), np.sin(e2), np.sin(a) * np.cos(e2)) * step; L.append(q)
        limbs.append((k, L))
    C, T = colony(rng, np.array(A), tr, step, H * .45, H * .06, r0=r0, r_tip=.006, limbs=limbs); S = Skel(rng); print(name, 'tips', len(T)); segs(S, C, 5, r0, .045, .016); rng.shuffle(T)
    for p, d in T[:nt]: S.tips.append((p, norm(d * V(1, .3, 1) + norm(p * V(1, 0, 1)) * .5 + rng.normal(0, .25, 3) * V(1, .4, 1)), rng.uniform(.75, 1.2), .08, (np.arctan2(p[2], p[0]) / 6.283) % 1))
    dress(name, S, 'oak', 'veg_bark_oak', sz, W, .30, leafmat(bare, list(rgb)), bare, keep=.9 if not bare else .6, k1=.32, k2=.10, minr=(.014, .025, .05), sides=(8, 5, 4, 3), vs=1.0, ut=.5, g2=.7, dist=3.5, floor=.36, cell=.28)
def redcedar(name, seed, H, Rm, nb, r0, rgb=(.60, .80, .62, .16)):
    """eastern red cedar: a dense dark spire, foliage to the ground, its outline ragged where single sprays reach out"""
    rng = RNG(seed); P = trunk_path(H, 14, rng, .02, .015); S = Skel(rng); S.seg.append((np.r_[P[:1] - V(0, .2, 0), P[1:]], r0, .015, 0, 0, .03, 0)); az = rng.uniform(0, 6); f = rng.uniform(0, 6.28, 3)
    for i in range(nb):
        t = ((i + rng.random()) / nb) ** 1.12; y = lerp(H * .035, H * .985, t); az += 2.4 + rng.normal(0, .3); l = Rm * np.interp(t, [0, .10, .30, .65, .9, 1], [.78, 1, .95, .62, .28, .10]) * (1 + .16 * np.sin(3 * az + f[0] + t * 5) + .12 * np.sin(5 * az + f[1])) * rng.uniform(.82, 1.12); e = np.radians(lerp(24, 72, t) + rng.normal(0, 7)); ph = rng.random(); fl = .035 * l
        C = curve(at_h(P, y), V(np.cos(az) * np.cos(e), np.sin(e), np.sin(az) * np.cos(e)), l, 3, bend=(0, .7, 0), wob=.08, rng=rng); S.seg.append((C, .008 + .008 * l, .004, 2, 0, fl, ph))
        for j in range(max(2, int(l * 4.6))): s = 1 - (j / max(2, l * 4.6)) * .62; q, tt = along(C, s); d = norm(tt * .55 + V(0, .75, 0) + rng.normal(0, .32, 3)); S.tips.append((q + d * rng.uniform(.02, .22), d, rng.uniform(.8, 1.2), fl * s + .02, ph))
    dress(name, S, 'dry', 'veg_bark_juniper', 1.02, W, .45, dict(trans=.30, normal=1.2, edge=.32, rough=.72, rgb=list(rgb)), keep=1, k1=.32, k2=.11, minr=(.012, .025, .05), prefix=('juniper', 'juniper', 'juniper'), cell=.24, dist=2.8, floor=.30, sides=(8, 5, 4, 3), vs=.9)
HW = dict(a=dict(z=(711, 23.0, 5.7, .27, .42), rgb=(1.0, .99, .78, .2)), b=dict(z=(717, 20.5, 4.6, .22, .46), rgb=(1.14, 1.08, .70, .2)), c=dict(z=(723, 17.0, 4.0, .16, .38), rgb=(.90, .95, .80, .2), nt=800, na=2600))
SPEC = {**{f'hardwood_{q}{x}': (lambda q=q, x=x, k=k: hardwood(f'hardwood_{q}{x}', *k['z'], bare=bool(x), **{a: b for a, b in k.items() if a != 'z'})) for q, k in HW.items() for x in ('', '_bare')},
    'dogwood_a': lambda: tiers('dogwood_a', 731, 5.2, 2.5, .075), 'dogwood_a_bare': lambda: tiers('dogwood_a_bare', 731, 5.2, 2.5, .075, True),
    'redcedar_a': lambda: redcedar('redcedar_a', 741, 8.4, 1.75, 120, .13), 'redcedar_b': lambda: redcedar('redcedar_b', 747, 5.2, 1.45, 84, .09)}
if __name__ == '__main__':
    for n in (SPEC if sys.argv[1:] == ['all'] else sys.argv[1:]): SPEC[n]()
