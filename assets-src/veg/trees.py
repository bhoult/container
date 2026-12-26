#!/usr/bin/env python3
"""Trees from a skeleton (trunk, boughs, branchlets) dressed with photographed spray cards.
  trees.py pine_a fir_b ... | all      -> assets-src/cache/veg/raw/<name>.glb (nodes LOD0..LOD2) + <name>.json"""
import sys, json, numpy as np
from veglib import *
def pickc(at, pre): return [at[k] for k in sorted(at) if k.startswith(pre)]
def trunk_path(H, n, rng, lean=.01, wob=.012):
    y = np.linspace(0, H, n) ** 1.0; a, b = rng.uniform(0, 6.28, 2); amp = H * wob; f = rng.uniform(1.2, 2.2)
    x = amp * (np.sin(y / H * f * 3 + a) - np.sin(a)) * .5 + H * lean * np.cos(b) * (y / H) ** 1.3; z = amp * (np.sin(y / H * f * 2.6 + b) - np.sin(b)) * .5 + H * lean * np.sin(b) * (y / H) ** 1.3; return np.stack([x, y, z], 1)
def trunk_rings(H, r0, n, taper=.8, flare=.35, fh=.5):
    s = np.linspace(0, 1, n) ** 1.35; r = r0 * (1 - s) ** taper + .008; r *= 1 + flare * np.exp(-s * H / fh); return s, r
def at_h(P, y): return np.array([np.interp(y, P[:, 1], P[:, k]) for k in range(3)])
def sway(H, y): return 0.0   # trunk sway is done in the shader from height alone
def add_trunk(M, mat, P, H, r0, sides, n, rng, vs, taper=.8, flare=.35, fh=.5, lobes=.10, urep=None):
    s, r = trunk_rings(H, r0, n, taper, flare, fh); Q = np.array([at_h(P, y * H) for y in s]); Q[0, 1] = -.25; a = np.linspace(0, 2 * np.pi, sides + 1); a[-1] = 0; ph = rng.uniform(0, 6.28, 3)
    root = np.exp(-s * H / (fh * 1.2))[:, None]; w = 1 + (lobes * np.sin(3 * a + ph[0]) + lobes * .8 * np.sin(5 * a + ph[1]))[None] * (root * 1.6 + .12) + .03 * np.sin(2 * a + ph[2] + s[:, None] * 9)
    M.tube(mat, Q, r, sides, vs, urep, wob=w); return lambda y: float(np.interp(y / H, s, r))

def shells(H, dens): return None
class Tree:
    """collects boughs once, then emits the levels of detail from the same skeleton"""
    def __init__(s, name, H, seed): s.name, s.H, s.rng, s.b, s.lod = name, H, np.random.default_rng(seed), [], [Mesh(), Mesh(), Mesh()]
def finish(T, dens, k, nmix, floor=.30, dist=5., up=.15, cell=.35, extra=None, lodk=(1, 1, 1)):
    occ = Occ(cell, k).fill([T.lod[0]], dens)
    for m, nm in zip(T.lod, (nmix, min(1, nmix + .08), min(1, nmix + .12))): shade_mesh(m, occ, nmix=nm, floor=floor, dist=dist, up=up)
    p = np.concatenate([q['p'] for q in T.lod[0].m.values()]); r = np.sqrt((p[:, 0] ** 2 + p[:, 2] ** 2).max())
    write_glb(RAW / f'{T.name}.glb', [(f'LOD{i}', m) for i, m in enumerate(T.lod)]); info = dict(name=T.name, height=round(float(p[:, 1].max()), 2), radius=round(float(r), 2), tris=[m.tris() for m in T.lod]); info.update(extra or {}); (RAW / f'{T.name}.json').write_text(json.dumps(info)); print(T.name, info, flush=True)

# ------------------------------------------------------------------ pine: bare trunk, clumped crown
def pine(name, H, seed, crown=.45, Rm=3.0, nb=44, r0=None, stubs=16, lean=.012, clump=1.0):
    at = atlas('pine'); T = Tree(name, H, seed); rng = T.rng; L0, L1, L2 = T.lod; bark, leaf = 'veg_bark_pine', 'veg_leaf_pine'; side, front, bough, dead = (pickc(at, k) for k in ('side', 'front', 'bough', 'dead')); r0 = r0 or H * .0125
    P = trunk_path(H, 24, rng, lean); rad = add_trunk(L0, bark, P, H, r0, 14, 17, rng, 1.6, .72, .30, .45); 
    for M, sd, n in ((L1, 7, 8), (L2, 4, 5)): add_trunk(M, bark, P, H, r0, sd, n, np.random.default_rng(seed), 1.6, .72, .30, .45, urep=max(1, round(2 * np.pi * r0 * 1.3 / 1.6)))
    y0 = H * (1 - crown); az = rng.uniform(0, 6.28)
    for i in range(stubs):   # dead, broken branches below the crown
        y = lerp(H * .16, y0 + 1.0, (i + rng.random()) / stubs); a = rng.uniform(0, 6.28); d = V(np.cos(a), rng.uniform(-.25, .25), np.sin(a)); p = at_h(P, y) + d * rad(y) * .6; l = rng.uniform(.25, 1.5) * lerp(.6, 1.2, y / H); Q = curve(p, d, l, 3, bend=(0, -.25, 0), wob=.08, rng=rng)
        L0.tube(bark, Q, np.linspace(.035, .012, 4) * lerp(.7, 1.1, rng.random()), 4, 1.6, 1, flex=np.linspace(0, .02, 4), phase=rng.random())
        if l > .7: L0.card(leaf, dead[i % 2], Q[1], norm(Q[-1] - Q[1]), rng.normal(size=3), rng.uniform(.55, .9), flex=(.01, .06), phase=rng.random())
        if l > 1.0: L1.card(leaf, dead[0], p, d, rng.normal(size=3), l * .6)
    for i in range(nb):
        t = ((i + rng.uniform(.1, .9)) / nb) ** .92; y = lerp(y0, H * .985, t); az += 2.4 + rng.normal(0, .35); prof = np.interp(t, [0, .12, .4, .75, 1], [.55, .9, 1.0, .68, .16]); l = Rm * prof * rng.uniform(.68, 1.18); el = np.radians(lerp(-12, 58, t ** 1.2) + rng.normal(0, 8)); ph = rng.random()
        d = V(np.cos(az) * np.cos(el), np.sin(el), np.sin(az) * np.cos(el)); p = at_h(P, y); Q = curve(p, d, l, 6, bend=(0, .55, 0), wob=.07, rng=rng); R = lerp(.016, .05, l / Rm) * r0 / .3; fx = lambda s: .30 * (l / 3.2) * s ** 1.6
        L0.tube(bark, Q, np.linspace(R, R * .25, 7), 4, 1.6, 1, flex=fx(np.linspace(0, 1, 7)), phase=ph); L1.tube(bark, Q[[0, 3, 6]], [R, R * .6, R * .2], 3, 1.6, 1, flex=fx(np.array([0, .5, 1])), phase=ph)
        n = max(4, int(round(l * 4.9 * clump)))   # foliage tufts sit on short branchlets on the outer part
        for j in range(n):
            s = 1 - (j / n) ** .9 * .74; q, tt = along(Q, s); x, _, z = basis(tt); a = rng.uniform(0, 6.28) if j else 0; out = 0 if j == 0 else 1; b = norm(tt * .75 + (x * np.cos(a) * 1.1 + V(0, 1, 0) * (.35 + .45 * np.sin(a))) * out); bl = 0 if j == 0 else rng.uniform(.15, .75) * (1.15 - s) ** .5 * min(1, l / 1.6) + .08; e = q + b * bl; f0 = fx(s)
            if bl > .22: L0.tube(bark, np.array([q, e]), [.014, .008], 3, 1.6, 1, flex=np.array([f0, f0 + .04]), phase=ph)
            g = norm(b + V(0, .45, 0) + rng.normal(0, .15, 3)); sz = rng.uniform(.95, 1.4); r1 = rng.normal(size=3); xx = norm(np.cross(g, r1)); fl = (f0 + .03, f0 + .12); base = e - g * .10
            L0.card(leaf, side[rng.integers(4)], base, g, xx, sz, flex=fl, phase=ph, flip=rng.random() < .5); L0.card(leaf, side[rng.integers(4)], base, g, np.cross(g, xx), sz, flex=fl, phase=ph, flip=rng.random() < .5)
            c = front[rng.integers(2)]; m = np.concatenate([L0.part(leaf)['p'][-1][:0]]) if False else None; L0.card(leaf, c, base + g * .36 * sz, xx, np.cross(xx, g), sz * 1.05, flex=(fl[1], fl[1]), phase=ph)
        for k, (roll, sz) in enumerate(((rng.normal(0, .3), 1.0), (1.571 + rng.normal(0, .3), .95))):   # LOD1: two crossed bough cards that follow the branch
            y1 = norm(Q[-1] - Q[0] + V(0, .1 * l, 0)); x, _, z = basis(y1); L1.card(leaf, bough[rng.integers(3)], Q[0] - y1 * .05 * l, y1, x * np.cos(roll) + z * np.sin(roll), (l + .4) / 2.75 * sz, rows=2, bow=-.12, flex=(0, fx(1)), phase=ph, crop=(0, 1, .12, 1))
        for j in range(9 if l > 1.4 else 5):
            s = 1 - (j / 9) ** .9 * .6; q, tt = along(Q, s); g = norm(tt * .8 + rng.normal(0, .5, 3) + V(0, .5, 0)); q = q + rng.normal(0, .16, 3) * l * .5 * (1.2 - s); L1.card(leaf, side[rng.integers(4)] if j % 3 else front[j % 2], q - g * (.1 if j % 3 else -.2), g, rng.normal(size=3), rng.uniform(1.1, 1.45), flex=(fx(s), fx(s) + .1), phase=ph)
        if True:
            y1 = norm(Q[-1] - Q[0] + V(0, .1 * l, 0)); x, _, z = basis(y1); ro = rng.normal(0, .5) + (i % 2) * 1.2; L2.card(leaf, bough[i % 3], Q[0] - y1 * .05 * l, y1, x * np.cos(ro) + z * np.sin(ro), (l + .7) / 2.6 * 1.15, flex=(0, fx(1)), phase=ph, crop=(0, 1, .15, 1))
            q, tt = along(Q, .85); L2.card(leaf, side[i % 4], q - V(0, .45, 0), V(0, 1, 0) + tt * .4, rng.normal(size=3), 1.75, flex=(fx(.8), fx(1)), phase=ph)
    top = at_h(P, H * .985)
    for k in range(3): L0.card(leaf, at['tip'], top - V(0, .35, 0), V(rng.normal(0, .08), 1, rng.normal(0, .08)), V(np.cos(k * 1.05), 0, np.sin(k * 1.05)), 1.1, flex=(.05, .15), phase=.3)
    for k in range(2): L1.card(leaf, at['tip'], top - V(0, .35, 0), V(0, 1, 0), V(np.cos(k * 1.57), 0, np.sin(k * 1.57)), 1.2, flex=(.05, .15), phase=.3)
    L2.card(leaf, at['tip'], top - V(0, .4, 0), V(0, 1, 0), V(1, 0, .3), 1.4)
    finish(T, dict(veg_leaf=.42), 1.0, .78, extra=dict(biomes=['forest', 'creek', 'lake'], kind='tree', mat=dict(veg_leaf_pine=dict(normal=1.3, edge=.35, rgb=[.86, 1.06, 1.0, .2]))))

# ------------------------------------------------------------------ fir / spruce: boughs to the ground
def fir(name, H, seed, Rm=None, per=8.5, y0=.35, r0=None, droop=1.0, tris=1.0):
    at = atlas('fir'); T = Tree(name, H, seed); rng = T.rng; L0, L1, L2 = T.lod; bark, leaf = 'veg_bark_fir', 'veg_leaf_fir'; spray, bough, sidec = (pickc(at, k) for k in ('spray', 'bough', 'side')); spray = spray[:3]; Rm = Rm or H * .17; r0 = r0 or H * .0115 + .02; P = trunk_path(H, 20, rng, .006, .005)
    rad = add_trunk(L0, bark, P, H, r0, 11, 14, rng, 1.2, .9, .25, .35)
    for M, sd, n in ((L1, 6, 5), (L2, 3, 3)): add_trunk(M, bark, P, H, r0, sd, n, np.random.default_rng(seed), 1.2, .9, .25, .35, urep=max(1, round(2 * np.pi * r0 * 1.25 / 1.2)))
    nb = int(H * per); az = rng.uniform(0, 6.28); yb = y0 * min(1, H / 8)
    for i in range(nb):
        t = ((i + rng.uniform(0, 1)) / nb); y = lerp(yb, H * .97, t); az += 2.4 + rng.normal(0, .3); l = Rm * (np.interp(t, [0, .08, .2], [.72, .95, .92]) if t < .2 else (1 - (t - .2) / .8) ** .88 * .92) * rng.uniform(.66, 1.2) + .24; el = np.radians(lerp(-24 * droop, 42, t ** 1.15) + rng.normal(0, 9)); ph = rng.random()
        d = V(np.cos(az) * np.cos(el), np.sin(el), np.sin(az) * np.cos(el)); Q = curve(at_h(P, y), d, l, 6, bend=(0, (lerp(.46, .25, t) + rng.normal(0, .12)) * droop, 0), wob=.06, rng=rng); fx = lambda s: .26 * (l / 3) * np.asarray(s) ** 1.5
        L0.tube(bark, Q[[0, 2, 4, 6]], np.linspace(.008 + .008 * l, .004, 4), 3, 1.2, 1, flex=fx(np.array([0, .33, .67, 1])), phase=ph)
        x, _, z = basis(Q[-1] - Q[0]); gap = .36 if l > 1.2 else .28; s = .07; side = rng.choice([-1, 1]); w = .56 + .22 * l
        while s < .93:   # flat side sprays, alternating, drooping at the edges
            q, tt = along(Q, s); xx, _, zz = basis(tt); th = np.radians(rng.uniform(42, 58)); dd = norm(tt * np.cos(th) + xx * side * np.sin(th) - V(0, rng.uniform(.02, .30) * droop, 0)); sz = min(1.25, w * (1.08 - s) ** .55 * rng.uniform(.95, 1.35)); X = np.cross(dd, zz + rng.normal(0, .34, 3))
            L0.card(leaf, spray[rng.integers(3)], q - dd * .04, dd, X, sz, flex=(fx(s), fx(s) + .06), phase=ph, bow=.10 * droop, rows=1 if sz < .7 else 2, flip=rng.random() < .5); s += gap / l * .5 * rng.uniform(.8, 1.2) * (.8 + .5 * sz); side = -side
        q, tt = along(Q, .97 - min(.55, .5 / l)); xx, _, zz = basis(tt); L0.card(leaf, spray[rng.integers(3)], q, tt, xx, max(.42, min(1.0, .55 * l + .15)), flex=(fx(.7), fx(1) + .04), phase=ph, rows=2, bow=.03)
        if l > .7:   # hanging twigs under the bough
            for u in np.arange(.08, .84, .85 / l * .5): q, tt = along(Q, u); L0.card(leaf, sidec[rng.integers(2)], q, tt, V(0, 1, 0) + rng.normal(0, .35, 3), min(1.15, .45 * l + .2) * rng.uniform(.75, 1.1), flex=(fx(u), fx(u) + .05), phase=ph)
        y1 = norm(Q[-1] - Q[0]); x, _, z = basis(y1); sc = (l + .28) / 2.8
        L1.card(leaf, bough[i % 2], Q[0], y1, x, sc * V(1.0, 1, 1)[0], rows=2 if l > 1 else 1, cols=2, fold=.16, bow=-.05 * droop, flex=(0, fx(1)), phase=ph); 
        if l > .6: L1.card(leaf, sidec[i % 2], Q[0] + y1 * .05, y1, V(0, 1, 0), (l + .1) / 1.2, flex=(0, fx(1)), phase=ph)
        if i % 2 == 0 or t > .8: L2.card(leaf, bough[i % 2], Q[0], y1, x + V(0, rng.normal(0, .35), 0), sc * 1.22, flex=(0, fx(1)), phase=ph)
        if i % 3 == 1: L2.card(leaf, sidec[i // 3 % 2], Q[0], y1, V(0, 1, 0), (l + .3) / 1.15, flex=(0, fx(1)), phase=ph)
    top = at_h(P, H * .955)
    for M, k0, sz in ((L0, 3, .62), (L1, 2, .7), (L2, 1, .85)):
        for k in range(k0): M.card(leaf, spray[k], top, V(0, 1, 0), V(np.cos(k * 1.05), 0, np.sin(k * 1.05)), sz * min(1, H / 9 + .3), flex=(.02, .08), phase=.2)
    finish(T, dict(veg_leaf=.5), 1.0, .62, dist=3.5, cell=.3, up=.2, extra=dict(biomes=['forest', 'creek', 'lake'], kind='tree', mat=dict(veg_leaf_fir=dict(normal=1.1, edge=.14, rgb=[.88, 1.05, 1.0, .2]))))
SPEC = dict(
    pine_a=lambda: pine('pine_a', 25.5, 101, .46, 3.3, 50), pine_b=lambda: pine('pine_b', 21.5, 102, .52, 3.0, 46), pine_c=lambda: pine('pine_c', 17.5, 103, .58, 2.7, 42, lean=.03), pine_d=lambda: pine('pine_d', 23.0, 104, .34, 2.4, 34, r0=.23, stubs=22),
    ponderosa_a=lambda: pine('ponderosa_a', 19.5, 121, .70, 3.5, 62, r0=.33, stubs=7), ponderosa_b=lambda: pine('ponderosa_b', 14.0, 122, .78, 3.1, 54, r0=.25, stubs=4, lean=.02), ponderosa_c=lambda: pine('ponderosa_c', 24.0, 123, .60, 3.9, 62, r0=.41, stubs=9),  # open-grown: thick bole, deep crown
    fir_a=lambda: fir('fir_a', 19.5, 201, 3.0, 7.4), fir_b=lambda: fir('fir_b', 14.5, 202, 2.6, 9.0), fir_c=lambda: fir('fir_c', 11.0, 203, 2.3, 10.5), fir_d=lambda: fir('fir_d', 8.0, 204, 1.8, 12.5))
if __name__ == '__main__':
    for n in (SPEC if sys.argv[1] == 'all' else sys.argv[1:]): SPEC[n]()
