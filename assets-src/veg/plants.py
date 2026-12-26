#!/usr/bin/env python3
"""Undergrowth, saplings, broadleaved trees and desert plants.   plants.py fern_a oak_b ... | all | list   -> assets-src/cache/veg/raw/<name>.glb + .json"""
import sys, json, numpy as np
from veglib import *
from trees import trunk_path, at_h, add_trunk, pickc
UP = V(0, 1, 0); RNG = np.random.default_rng
def save(name, lods, kind, biomes, mat=None, **extra):
    p = np.concatenate([q['p'] for q in lods[0].bake().m.values()]); r = np.sqrt((p[:, 0] ** 2 + p[:, 2] ** 2).max()); kindinfo = {k: extra.pop(k) for k in ('lod', 'far') if k in extra}; info = dict(name=name, kind=kind, **kindinfo, height=round(float(p[:, 1].max()), 3), radius=round(float(r), 3), tris=[m.tris() for m in lods], biomes=biomes, **({'mat': mat} if mat else {}), **extra); write_glb(RAW / f'{name}.glb', [(f'LOD{i}', m) for i, m in enumerate(lods)]); (RAW / f'{name}.json').write_text(json.dumps(info)); print(name, info['height'], info['radius'], info['tris'], flush=True)
def disc(rng, r): a, q = rng.uniform(0, 6.283), r * np.sqrt(rng.random()); return V(np.cos(a) * q, 0, np.sin(a) * q), a
def hdir(a, y=0.): return V(np.cos(a), y, np.sin(a))
# ---------------------------------------------------------------- grass, flowers, reeds
def cards(M, mat, cells, rng, n, r, sz, flex, tilt=.18, rows=1):
    a0 = rng.uniform(0, 3.14)
    for i in range(n): p, _ = disc(rng, r); a = a0 + i * 3.1416 / n + rng.normal(0, .15); M.card(mat, cells[i % len(cells)], p - V(0, .05 * sz, 0), UP + np.cross(UP, hdir(a)) * rng.normal(0, tilt), hdir(a), sz * rng.uniform(.88, 1.12), rows=rows, bow=.05 * (rows > 1), flex=(0, flex), phase=rng.random(), flip=rng.random() < .5)
def grass(name, seed, at, mat, card, H, W, nb, r, biomes, nc=4, wb=.010, lean=.45, heads=None, rgb=None, trans=.75, sz=None, winter=None):
    A = atlas(at); rng = RNG(seed); bl = pickc(A, 'blade'); cc = pickc(A, card); M = [Mesh() for _ in range(3)]; sz = sz or H / (cc[0]['m'][3] * .86)
    for i in range(nb):
        p, a = disc(rng, r); ln = lean * rng.uniform(.4, 1.5); l = H * rng.uniform(.65, 1.15); d = norm(hdir(a) * ln + UP); P = curve(p - V(0, .01, 0), d, l, 3, bend=hdir(a, -.55) * ln * 1.5, rng=rng); ribbon(M[0], mat, bl[rng.integers(8)], P, wb * rng.uniform(.8, 1.5) / .8, up=norm(hdir(a + rng.normal(0, 1.2)) + V(0, .6, 0)), flex=(0, .26 * H), phase=rng.random())
    cards(M[0], mat, cc, rng, nc, r * .5, sz, .26 * H); rng = RNG(seed + 1); cards(M[1], mat, cc, rng, 3, r * .4, sz * 1.08, .26 * H); cards(M[2], mat, cc, rng, 2, r * .3, sz * 1.18, .26 * H, .08)
    save(name, [low(m, H) for m in M], 'grass', biomes, {mat: dict(trans=trans, normal=.5, edge=.12, rough=.55, **({'rgb': rgb} if rgb else {}))}, width=W, **({'winter': winter} if winter else {}))
def flowers(name, seed, card, head, H, nf, biomes, hs=.05):
    A = atlas('under'); mat = 'veg_leaf_under'; rng = RNG(seed); bl = pickc(A, 'blade'); M = [Mesh() for _ in range(3)]
    if head:
        for i in range(nf):
            p, a = disc(rng, .13); h = H * rng.uniform(.6, 1.1); P = curve(p, UP + hdir(a) * .25, h, 2, bend=rng.normal(0, .15, 3), rng=rng); ribbon(M[0], mat, bl[1], P, .006, up=hdir(a + 1.5), flex=(0, .10), phase=i / nf); n = norm(UP + hdir(rng.uniform(0, 6.28)) * rng.uniform(.2, .9)); x, y, z = basis(np.cross(n, hdir(a + .3)), n); k = P[-1]; M[0].card(mat, A[head], k, y, x, hs * rng.uniform(.85, 1.2), flex=(.10, .10), phase=i / nf)
        for i in range(9): p, a = disc(rng, .09); P = curve(p, UP + hdir(a) * .6, H * rng.uniform(.4, .7), 2, bend=hdir(a, -.6), rng=rng); ribbon(M[0], mat, bl[rng.integers(8)], P, .014, up=hdir(a, .6), flex=(0, .06), phase=rng.random())
        cards(M[0], mat, [A[card]], rng, 2, .05, H / .35, .1)
    else:
        for i in range(nf): p, a = disc(rng, .20); s = H / .62 * rng.uniform(.7, 1.1); b = rng.uniform(0, 3); y = UP + rng.normal(0, .10, 3); [M[0].card(mat, A[f'{card}{i % 2}'], p, y, hdir(b + k * 1.57), s, flex=(0, .12), phase=i / nf) for k in range(2)]
    rng = RNG(seed + 3); cc = [A[card]] if head else [A[card + '0'], A[card + '1']]
    for k, (n, s) in enumerate(((3, 1.08), (2, 1.2))):
        if head: cards(M[k + 1], mat, cc, rng, n, .05, H / .35 * s, .1)
        else: cards(M[k + 1], mat, cc, rng, n * 2, .16, H / .62 * s, .1)
    save(name, [low(m, H, .7) for m in M], 'flower', biomes, {mat: dict(trans=.7, normal=.5, edge=.06, rough=.6, rgb=[1, 1, 1, .08])})
def reeds(name, seed, H, n, cat, biomes):
    A = atlas('under'); mat = 'veg_leaf_under'; bl = pickc(A, 'blade'); M = [Mesh() for _ in range(3)]
    for k, (cnt, seg, w) in enumerate(((n, 3, 1), (n // 2, 2, 1.6), (max(4, n // 4), 1, 2.6))):
        rng = RNG(seed)
        for i in range(cnt): p, a = disc(rng, .20); l = H * rng.uniform(.6, 1.05); P = curve(p, UP + hdir(a) * rng.uniform(.05, .22), l, seg, bend=hdir(a, -.2) * rng.uniform(.1, .8), rng=rng); ribbon(M[k], mat, bl[[0, 2, 3, 4, 6, 7][rng.integers(6)]], P, .024 * w * rng.uniform(.8, 1.3), up=hdir(a + rng.normal(0, .9), .2), flex=(0, .22 * H), phase=rng.random())
        for i in range(cat if k < 2 else 0): p, a = disc(rng, .14); h = H * rng.uniform(.85, 1.08); P = curve(p, UP + hdir(a) * .06, h, 2, rng=rng); M[k].tube('veg_bark_cattail', P, [.005, .004, .0035], 4 if k == 0 else 3, .1, 1, flex=np.array([0, .07, .2]) * H, phase=.3); Q = np.array([P[-1] + UP * y for y in (-.20, -.18, -.03, -.01)]); M[k].tube('veg_bark_cattail', Q, [.004, .012, .0115, .003], 7 if k == 0 else 4, .1, 1, flex=.2 * H, phase=.3)
    save(name, [low(m, H, .6, .35) for m in M], 'shrub', biomes, {mat: dict(trans=.7, normal=.5, edge=.05, rough=.5, rgb=[1.05, .98, .9, .15])}, winter=[0, .95])
def fern(name, seed, n, L, biomes):
    A = atlas('under'); mat = 'veg_leaf_under'; fr = pickc(A, 'frond'); M = [Mesh() for _ in range(3)]
    for k, (cnt, seg, cols, w) in enumerate(((n, 5, 2, 1.), (int(n * .7), 3, 1, 1.15), (5, 2, 1, 1.5))):
        rng = RNG(seed); a = rng.uniform(0, 6)
        for i in range(cnt): a += 2.4 + rng.normal(0, .25); e = rng.uniform(1.5, 3.4) if i % 3 else rng.uniform(.8, 1.4); l = L * rng.uniform(.7, 1.1); P = curve(hdir(a) * .03, hdir(a) + UP * e, l, seg, bend=hdir(a, -.55) * rng.uniform(1.0, 1.7), rng=rng); ribbon(M[k], mat, fr[i % 2], P, .40 * l / .85 * w, cols=cols, fold=.28 if cols > 1 else 0, flex=(0, .16), phase=rng.random(), flip=rng.random() < .5)
    save(name, [low(m, L * .8, .5, .4) for m in M], 'fern', biomes, {mat: dict(trans=.8, normal=.7, edge=.08, rough=.6)})
def bush(name, seed, at, cell, H, Rr, n, biomes, kind='shrub', mat=None, base=.0, stems=None, dead=0, spread=.75, k1=.40, k2=.16, winter=None):
    """low shrub: sprays fanning out from the foot, two crossed cards each"""
    A = atlas(at); mt = f'veg_leaf_{at}'; cc = pickc(A, cell); M = [Mesh() for _ in range(3)]; ch = cc[0]['m'][3]
    for k, (cnt, g) in enumerate(((n, 1.), (max(6, int(n * k1)), 1.30), (max(4, int(n * k2)), 1.7))):
        rng = RNG(seed); a = rng.uniform(0, 6)
        for i in range(cnt):
            a += 2.4 + rng.normal(0, .3); u = np.sqrt((i + .5) / cnt); lean = u * spread * 1.35; d = norm(UP + hdir(a) * lean); h = H * rng.uniform(.75, 1.08) * (1 - .22 * u); s = h / ch * rng.uniform(.85, 1.1) * g * .74; b = hdir(a) * Rr * u * .38 + d * h * base * rng.uniform(.4, 1); x = rng.normal(size=3); f = (.02, .10 * H + .03); ph = rng.random(); x1 = norm(np.cross(d, x))
            M[k].card(mt, cc[i % len(cc)], b, d, x1, s, flex=f, phase=ph, flip=rng.random() < .5)
            if k < 2: M[k].card(mt, cc[(i + 1) % len(cc)], b, d, np.cross(d, x1), s, flex=f, phase=ph)
            if stems and k == 0 and i % 2 == 0: M[0].tube(stems[0], np.array([hdir(a) * .02, b + d * h * .3, b + d * h * .62]), [stems[1], stems[1] * .7, stems[1] * .3], 4, .5, 1, flex=np.array([0, .02, .04]), phase=ph)
        for i in range(dead if k < 2 else 0): a = rng.uniform(0, 6.28); M[k].card(mt, A['dead'], V(0, 0, 0), norm(UP + hdir(a) * rng.uniform(.4, 1)), hdir(a + 1.5), H * rng.uniform(.7, 1.1) / .88, flex=(0, .05))
    occ = Occ(max(.06, H * .12), 1.0).fill([M[0]], {'veg_leaf': .4}); [shade_mesh(m, occ, nmix=.72, floor=.34, dist=H * 1.2, up=.25) for m in M]; save(name, M, kind, biomes, {mt: {**dict(trans=.45, normal=1.0, edge=.25), **(mat or {})}}, **({'winter': winter} if winter else {}))
def litter(name, seed, cell, biomes, S=1.0):
    A = atlas('litter'); mat = 'veg_leaf_litter'; c = A[cell]; rng = RNG(seed); M = []
    for n in (5, 1):
        m = Mesh(); g = np.linspace(0, 1, n + 1); X, Z = np.meshgrid(g, g); p = np.stack([(X - .5) * 1.1 * S, .012 + (.022 * np.maximum(0, 1 - 3.2 * ((X - .5) ** 2 + (Z - .5) ** 2)) + (rng.uniform(0, .012, X.shape) if n > 1 else 0)), (.5 - Z) * 1.1 * S], -1); u = np.stack([lerp(c['uv'][0], c['uv'][2], X), lerp(c['uv'][1], c['uv'][3], Z)], -1); k = n + 1; i = (np.arange(n)[:, None] * k + np.arange(n)[None]).ravel(); m.add(mat, p.reshape(-1, 3), UP, u.reshape(-1, 2), np.concatenate([np.stack([i, i + 1, i + k + 1], 1), np.stack([i, i + k + 1, i + k], 1)])); M.append(m)
    save(name, M, 'litter', biomes, {mat: dict(trans=.05, normal=1, edge=.02, rough=.85, moves=False)})
def moss(name, seed, biomes, n=5):
    """a few low cushions grown together, their rims under the ground, so that the edge follows the soil"""
    M = []
    for sg, rg in ((14, 5), (9, 3)):
        rng = RNG(seed); m = Mesh()
        for i in range(n):
            c = V(0, 0, 0) if i == 0 else hdir(i * 2.4 + rng.uniform(0, .8)) * rng.uniform(.14, .27); R = rng.uniform(.13, .20) if i == 0 else rng.uniform(.05, .13); h = R * rng.uniform(.26, .38); f = rng.uniform(0, 6.28, 6); a = np.linspace(0, 2 * np.pi, sg + 1)[:-1]; P = [V(0, h, 0)]
            for j in range(1, rg + 1): t = j / rg; r = R * np.sin(t * 1.6) * (1 + .20 * np.sin(2 * a + f[0]) + .15 * np.sin(3 * a + f[1]) + .11 * np.sin(5 * a + f[2]) * t + .10 * np.sin(8 * a + f[5]) * t); y = h * np.cos(t * 1.95) * (1 + .16 * np.sin(4 * a + f[4]) * t); P += list(np.stack([np.cos(a) * r, y, np.sin(a) * r], 1))
            P = np.array(P); F = np.array([[0, 1 + (k + 1) % sg, 1 + k] for k in range(sg)] + [t for j in range(rg - 1) for k in range(sg) for t in ([1 + j * sg + k, 1 + j * sg + (k + 1) % sg, 1 + (j + 1) * sg + k], [1 + j * sg + (k + 1) % sg, 1 + (j + 1) * sg + (k + 1) % sg, 1 + (j + 1) * sg + k])]); N = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(N, F[:, q], fn) for q in range(3)]; m.add('veg_bark_moss', P + c, norm(norm(N) + V(0, .8, 0)), (P + c)[:, [0, 2]] / .45, F)
        m.bake(); q = m.m['veg_bark_moss']; q['c'][:, 0] = lerp(.8, 1, np.clip(q['p'][:, 1] / .04, 0, 1)); M.append(m)
    save(name, M, 'litter', biomes, dict(veg_bark_moss=dict(rough=.95, moves=False)))
# ---------------------------------------------------------------- saplings
def sapling(name, seed, kind, H, biomes):
    at = atlas(kind); leaf, bark = f'veg_leaf_{kind}', f'veg_bark_{kind}'; M = [Mesh() for _ in range(3)]; pine = kind == 'pine'; cc = pickc(at, 'side' if pine else 'spray')[:3]; P = trunk_path(H, 8, RNG(seed), .03, .02); r0 = .008 + H * .011; nb = int(H * (13 if pine else 17)) + 6
    for k, (stp, g) in enumerate(((1, 1.), (2, 1.32), (5, 1.9))):
        rng = RNG(seed + 5); M[k].tube(bark, P * V(1, .97, 1), np.linspace(r0, r0 * .25, 8), 6 - k, 1.2, 1); az = rng.uniform(0, 6)
        for i in range(nb):
            t = (i + rng.uniform(0, .8)) / nb; az += 2.4 + rng.normal(0, .3); y = lerp(.10 if not pine else .22, .96, t) * H; l = (H * .34 * (1 - t) ** .8 + .13) * rng.uniform(.75, 1.15); e = np.radians(lerp(2, 58, t) + rng.normal(0, 8)); d = V(np.cos(az) * np.cos(e), np.sin(e), np.sin(az) * np.cos(e)); ph = rng.random(); jj = rng.random(6)
            if i % stp: continue
            p = at_h(P, y); Q = curve(p, d, l, 3, bend=(0, .35, 0), rng=rng); f = (.0, .05 + .05 * l)
            if k == 0: M[0].tube(bark, Q[[0, 2]], [r0 * .35, r0 * .12], 3, 1.2, 1, flex=np.array([0, .03]), phase=ph)
            for j in range(3 if k == 0 else 2 if k == 1 else 1):
                s = [.95, .30, .55][j]; q, tt = along(Q, s * .55 if j else .0); x, _, z = basis(tt); sd = [0, 1, -1][j]; dd = norm(tt + x * sd * .85 + V(0, .15 if pine else -.06, 0)); ln = l * (1.18 if j == 0 else .72) * g; c = cc[int(jj[j] * 3)]
                if pine: M[k].card(leaf, c, q, dd, x * np.cos(jj[3] * 6) + z * np.sin(jj[3] * 6), max(.36, ln) / .78, flex=f, phase=ph); (M[k].card(leaf, c, q, dd, z * np.cos(jj[3] * 6) - x * np.sin(jj[3] * 6), max(.36, ln) / .78, flex=f, phase=ph) if k < 2 else None)
                else: M[k].card(leaf, c, q, dd, np.cross(dd, z + (jj[4] - .5) * .7 * x), max(.22, ln) / 1.05, bow=.08, rows=2 if k == 0 and j == 0 else 1, flex=f, phase=ph)
        for j in range(3 if k == 0 else 2): M[k].card(leaf, at['tip'] if pine else at['spray3'], at_h(P, H * .84), UP, hdir(j * 1.05 if k == 0 else j * 1.57), (.42 if pine else .5) * min(1, H / 2 + .3) * g, flex=(.02, .06), phase=.4)
    occ = Occ(max(.1, H * .07), 1.0).fill([M[0]], {'veg_leaf': .42}); [shade_mesh(m, occ, nmix=.68, floor=.34, dist=H * .5, up=.2) for m in M]
    save(name, M, 'sapling', biomes, {leaf: dict(normal=1.1, edge=.3 if pine else .12, rgb=[.92, 1.1, 1., .2] if pine else [.95, 1.12, 1., .2])})
# ---------------------------------------------------------------- broadleaved trees and junipers: grow a skeleton, then dress its tips
class Skel:
    def __init__(s, rng): s.rng, s.seg, s.tips = rng, [], []   # seg: (polyline, r0, r1, level, flex0, flex1, phase); tips: (point, dir, size, flex, phase)
def grow(S, p, d, L, r, lv, P, flex, ph):
    rng = S.rng; n = 5 if lv < 2 else 3; C = curve(p, d, L, n, bend=P['bend'][min(lv, 3)], wob=P['wob'], rng=rng); last = lv >= P['depth']; r1 = r * (.55 if not last else .3); f1 = flex + (.03 if lv < 2 else .06); S.seg.append((C, r, r1, lv, flex, f1, ph))
    if last:
        for s in P['tipat']: q, t = along(C, s); S.tips.append((q, norm(t + rng.normal(0, .35, 3)), rng.uniform(.85, 1.2), f1, ph))
        return
    k = P['kids'][lv]; a0 = rng.uniform(0, 6.28)
    for i in range(k):
        s = lerp(P['from'][lv], 1.0, (i + .5 * rng.random()) / max(1, k - 1)) if k > 1 else 1; s = min(1, s); q, t = along(C, s); x, _, z = basis(t); a = a0 + i * 2.4 + rng.normal(0, .3); th = np.radians(rng.uniform(*P['ang'][min(lv, 2)])) * (.45 if s > .97 else 1); dd = t * np.cos(th) + (x * np.cos(a) + z * np.sin(a)) * np.sin(th); dd = norm(dd + V(0, P['lift'], 0)); grow(S, q, dd, L * P['len'][lv] * rng.uniform(.72, 1.15) * (1.12 - .35 * s), max(.006, lerp(r, r1, s) * P['rad']), lv + 1, P, lerp(flex, f1, s), ph if lv else rng.random())
    if lv >= 1: S.tips.append((C[-1], norm(C[-1] - C[-2]), 1.0, f1, ph))
def dress(name, S, at, bark, sz, biomes, dens, mat, bare=False, kind='tree', trunk=None, keep=1.0, k1=.34, k2=.075, floor=.32, cell=.35, dist=4.5, sides=(9, 6, 4, 3), vs=1.4, minr=(.0, .02, .06), prefix=('side', 'front', 'bough'), nmix=.72, occk=1.0, ut=None, g2=.60):
    A = atlas(at); leaf = f'veg_leaf_{at}'; rng = RNG(77); M = [Mesh() for _ in range(3)]; pre = ('twig', 'twig', 'bareb') if bare else prefix; side, front, big = (pickc(A, x) for x in pre)
    for C, r, r1, lv, f0, f1, ph in S.seg:
        for k in range(3):
            rm = r[0] if np.ndim(r) else r
            if rm < minr[k] or (k == 2 and lv > 1): continue
            idx = [np.arange(len(C)), np.unique([0, len(C) // 2, len(C) - 1]), np.array([0, len(C) - 1])][k] if len(C) < 7 else np.unique(np.r_[np.arange(0, len(C), (1, 3, 6)[k]), len(C) - 1]); R = r if np.ndim(r) else np.linspace(r, r1, len(C))
            if lv == 0 and not np.ndim(r): R = R * (1 + .45 * np.exp(-np.linspace(0, 1, len(C)) * 7))
            M[k].tube(bark, C[idx], R[idx], max(3, sides[min(lv, 3)] - k * 2), vs, max(1, round(2 * np.pi * rm / (ut or vs))) * (ut or vs) / vs if lv < 2 or ut else 1, flex=np.linspace(f0, f1, len(C))[idx], phase=ph)
    T = S.tips; n = len(T); rng.shuffle(T)
    for k, (share, g) in enumerate(((keep, 1.), (k1, (keep / k1) ** .5 * .94), (k2, (keep / k2) ** .5 * (.72 if pre[2].startswith('b') else g2)))):
        for i, (p, d, s, f, ph) in enumerate(T[:max(8, int(n * share))]):
            y = norm(d + V(0, .15, 0)); x = norm(np.cross(y, rng.normal(size=3))); sc = sz * s * g; fl = (f, f + .10); b = p - y * .22 * sc
            if k == 2 and pre[2].startswith('b'): c = big[i % len(big)]; M[k].card(leaf, c, p - y * 1.35 * sc * .42, y, x, sc * .42, flex=fl, phase=ph, crop=(0, 1, .14, 1)); continue
            M[k].card(leaf, side[i % len(side)], b, y, x, sc, flex=fl, phase=ph, flip=i % 3 == 0)
            if k == 0 or not bare: M[k].card(leaf, side[(i + 1) % len(side)], b, y, np.cross(y, x), sc, flex=fl, phase=ph)
            if not bare and (k == 0 and i % 2 == 0): M[k].card(leaf, front[i % len(front)], p + y * .22 * sc, x, np.cross(x, y), sc * 1.05, flex=(fl[1], fl[1]), phase=ph)
    occ = Occ(cell, occk).fill([M[0]], {'veg_leaf': dens}); [shade_mesh(m, occ, nmix=nmix + .06 * i if not bare else .3, floor=floor if not bare else .6, dist=dist, up=.12) for i, m in enumerate(M)]; save(name, M, kind, biomes, {leaf: mat})
def colony(rng, A, trunk, step, di, dk, r_tip=.009, pw=2.35, r0=.35, droop=0., wob=.16, limbs=()):
    """space colonisation: branches grow towards the free points A of the crown until all are reached. limbs: [(trunk node, [points])], main limbs that exist from the start. Returns chains [(points, radii, limb id)] and tips [(point, dir)]"""
    N = [np.asarray(p, float) for p in trunk]; par = [i - 1 for i in range(len(N))]; D = [UP] * len(N)
    for k, L in limbs:
        for q in L: d = norm(q - N[k]); N.append(np.asarray(q, float)); par.append(k); D.append(d); k = len(N) - 1
    A = A.copy(); X = np.array(N); dd = ((A[:, None] - X[None]) ** 2).sum(-1); dd[:, :len(trunk) - 2 if not limbs else len(trunk)] = 1e9; near = np.argmin(dd, 1); nd = np.sqrt(((A - X[near]) ** 2).sum(-1)); first = len(trunk)
    for it in range(400):
        if not len(A): break
        ok = nd < di
        if not ok.any(): ok = nd <= nd.min() + 1e-6
        q = near[ok]; v = norm(A[ok] - X[q]); S = np.zeros_like(X); np.add.at(S, q, v); ids = np.unique(q); new = []
        for i in ids: d = norm(norm(S[i]) + rng.normal(0, wob, 3) + np.array(D[i]) * .35 - UP * droop); new.append(X[i] + d * step); par.append(int(i)); D.append(d)
        k0 = len(X); X = np.r_[X, np.array(new)]; dd = np.sqrt(((A[:, None] - X[None, k0:]) ** 2).sum(-1)); j = dd.argmin(1); m = dd[np.arange(len(A)), j]; up = m < nd; near[up] = j[up] + k0; nd[up] = m[up]; keep = nd > dk; A, near, nd = A[keep], near[keep], nd[keep]
        if len(X) > 9000: break
    n = len(X); ch = [[] for _ in range(n)]; [ch[p].append(i) for i, p in enumerate(par) if p >= 0]; r = np.zeros(n)
    for i in range(n - 1, -1, -1): r[i] = (sum(r[c] ** pw for c in ch[i])) ** (1 / pw) if ch[i] else r_tip
    r = r_tip + (r - r_tip) * (r0 - r_tip) / max(1e-6, r[len(trunk) - 1] - r_tip); C, T = [], []; st = [(0, None, 0)]; nid = 0
    while st:
        i, pr, limb = st.pop(); P, R = ([X[pr]], [r[i]]) if pr is not None else ([], [])
        while True:
            P.append(X[i]); R.append(r[i]); c = sorted(ch[i], key=lambda q: -r[q])
            for q in c[1:]: nid += 1; st.append((q, i, limb or nid))
            if not c: break
            i = c[0]
        C.append((np.array(P), np.array(R), limb))
    for i in range(first, n):
        if r[i] < r_tip * 3.4: T.append((X[i], np.array(D[i])))
    return C, T
def oak(name, seed, H, Wd, r0, bare=False, fork=.16, nl=5, nt=1500, sz=1.42, na=2400, minr=(.040, .075, .135), biomes=('meadow', 'lake'), bark='bark_oak'):
    """open-grown oak: a short bole that divides into several heavy limbs at once, and a dense rounded crown, as wide as the tree is high, whose skirt hangs low"""
    rng = RNG(seed); f = rng.uniform(0, 6.28, 6); A = []; y0 = H * .56
    while len(A) < na:
        d = norm(rng.normal(size=3)); az = np.arctan2(d[2], d[0]); lump = 1 + .09 * np.sin(3 * az + f[0]) + .07 * np.sin(5 * az + f[1] + 2 * d[1]) + .09 * np.sin(8.4 * d[1] + f[2] + 2 * az); q = d * rng.random() ** .24 * lump; p = V(q[0] * Wd / 2, y0 + q[1] * (H * .43 if q[1] > 0 else H * .40), q[2] * Wd / 2 * .94); h = np.hypot(p[0], p[2])
        if p[1] > H * (.30 - .10 * min(1, h / (Wd * .42))) and h > .5: A.append(p)
    hb = H * fork; tr = [V(.10 * np.sin(y * 1.1), y, .08 * np.cos(y * .9)) for y in np.linspace(-.25, hb, 5)]; step = H * .032; limbs = []; a0 = rng.uniform(0, 6.28)
    for i in range(nl):   # one limb rises, the others lean out all round
        a = a0 + i * 6.283 / (nl - 1) + rng.normal(0, .18); e = np.radians(76 if i == nl - 1 else rng.uniform(34, 52)); k = 4 if i % 2 == 0 else 3; q = tr[k]; L = []; l = H * (.20 if i < nl - 1 else .17)
        for j in range(int(l / step)): e2 = e + .05 * j + rng.normal(0, .07); a += rng.normal(0, .08); q = q + V(np.cos(a) * np.cos(e2), np.sin(e2), np.sin(a) * np.cos(e2)) * step; L.append(q)
        limbs.append((k, L))
    C, T = colony(rng, np.array(A), tr, step, H * .42, H * .050, r0=r0, r_tip=.010, limbs=limbs); S = Skel(rng); print(name, 'tips', len(T), 'used', min(nt, len(T)))
    P, R, limb = C[0]; C[:1] = [(P[:5], R[:5], 0), (np.r_[[P[4] - V(0, r0 * 1.2, 0)], P[4:]], np.r_[R[4] * .8, R[4:]], 1)]   # the bole on its own, so that it stays upright at every level; the limb starts inside it
    for P, R, limb in C:
        if len(P) < 2: continue
        R = R * (1 + .34 * np.exp(-np.clip(P[:, 1] + .1, 0, 9) / (r0 * 1.1))) if limb == 0 else R; ph = (limb * .618) % 1; fl = .10 * (1 - np.sqrt(np.clip(R / r0, 0, 1))) ** 1.5; S.seg.append((P, R, R[-1], 0 if limb == 0 and P[0][1] < 0 else 1 if R[0] > .10 else 2 if R[0] > .035 else 3, fl[0], fl[-1], ph))
    c = V(0, y0 * .8, 0); rng.shuffle(T)
    for p, d in T[:nt]: S.tips.append((p, norm(d + norm(p - c) * .7 + rng.normal(0, .35, 3)), rng.uniform(.8, 1.25), .09, (np.arctan2(p[2], p[0]) / 6.283) % 1))
    dress(name, S, 'oak', 'veg_' + bark, sz if not bare else sz * .95, list(biomes), .30, dict(trans=.85, normal=.9, edge=.3, rough=.68, shade=.05, rgb=[1.0, .97, .80, .2]) if not bare else dict(trans=.1, normal=.6, edge=.12, rough=.9), bare, keep=.80 if not bare else .55, k1=.25, k2=.070, minr=minr, sides=(10, 6, 4, 3), vs=2.0, ut=1.0, g2=.68, dist=5.5, floor=.30)
def aspen(name, seed, H, Rm, bare=False, nb=46, clear=.34):
    rng = RNG(seed); P = trunk_path(H, 16, rng, .02, .02); S = Skel(rng); r0 = H * .0088 + .02; S.seg.append((np.r_[P[:1] - V(0, .2, 0), P[1:]], r0, .02, 0, 0, .03, 0)); az = rng.uniform(0, 6)
    for i in range(nb):
        t = ((i + rng.random()) / nb) ** .85; y = lerp(H * clear, H * .98, t); az += 2.4 + rng.normal(0, .35); l = Rm * np.interp(t, [0, .2, .5, 1], [.62, 1, .85, .18]) * rng.uniform(.65, 1.15); e = np.radians(lerp(12, 58, t) + rng.normal(0, 10)); ph = rng.random(); f = .07 * l; C = curve(at_h(P, y), V(np.cos(az) * np.cos(e), np.sin(e), np.sin(az) * np.cos(e)), l, 4, bend=(0, .35, 0), wob=.09, rng=rng); S.seg.append((C, .010 + .010 * l, .004, 2, 0, f, ph))
        for j in range(max(3, int(l * 5.2))): s = 1 - (j / max(3, l * 5.2)) ** .9 * .78; q, tt = along(C, s); d = norm(tt * .7 + rng.normal(0, .6, 3) + V(0, .1, 0)); e2 = q + d * rng.uniform(.08, .5) * (1.2 - s); S.tips.append((e2, d, rng.uniform(.8, 1.15), f * s + .03, ph)); (S.seg.append((np.array([q, (q + e2) / 2, e2]), .006, .003, 3, f * s, f * s + .03, ph)) if j % 2 else None)
    dress(name, S, 'aspen', 'veg_bark_aspen', 1.12, ['meadow', 'creek', 'lake'], .34, dict(trans=1.0, normal=.8, edge=.3, rough=.5) if not bare else dict(trans=.1, normal=.6, edge=.12, rough=.9), bare, keep=1 if not bare else .7, k1=.36, k2=.12, sides=(9, 5, 4, 3), vs=1.0)
def juniper(name, seed, H, stems, biomes=('desert',)):
    rng = RNG(seed); S = Skel(rng); P = dict(depth=3, kids=[5, 5, 4], ang=[(20, 60), (28, 65), (25, 60)], len=[.62, .60, .5], rad=.62, bend=[(0, .2, 0), (0, .3, 0), (0, .3, 0), (0, .2, 0)], wob=.16, lift=.22, tipat=(.5, 1.0), **{'from': [.30, .25, .2]}); a0 = rng.uniform(0, 6)
    for i in range(stems): a = a0 + i * 6.283 / stems; grow(S, hdir(a) * .08 * (stems > 1) - V(0, .15, 0), norm(UP + hdir(a) * rng.uniform(.25, .6) * (stems > 1)), H * .48 * rng.uniform(.8, 1.1), .055 * H / 3.5 + .03, 0, P, 0, rng.random())
    dress(name, S, 'dry', 'veg_bark_juniper', 1.02, list(biomes), .45, dict(trans=.35, normal=1.2, edge=.32, rough=.7), keep=1 if stems == 1 else .42, k1=.3 if stems == 1 else .14, k2=.09 if stems == 1 else .04, minr=(.012, .025, .06), prefix=('juniper', 'juniper', 'juniper'), cell=.22, dist=2.5, floor=.34, sides=(7, 5, 4, 3), vs=.7)
F = ['forest', 'creek', 'lake']; D = ['desert']; ME = ['meadow', 'lake']
SPEC = dict(
    sapling_a=lambda: sapling('sapling_a', 1, 'pine', 2.6, F), sapling_b=lambda: sapling('sapling_b', 2, 'fir', 2.2, F), sapling_c=lambda: sapling('sapling_c', 3, 'fir', 1.05, F), sapling_d=lambda: sapling('sapling_d', 4, 'pine', 1.3, F),
    fern_a=lambda: fern('fern_a', 11, 13, .85, F), fern_b=lambda: fern('fern_b', 12, 9, .60, F), fern_c=lambda: fern('fern_c', 13, 17, 1.05, F),
    shrub_berry_a=lambda: bush('shrub_berry_a', 21, 'under', 'berry', .55, .45, 17, F, stems=('veg_bark_fir', .006), winter=[.35, .7]), shrub_berry_b=lambda: bush('shrub_berry_b', 22, 'under', 'berry', .95, .75, 30, F, base=.45, stems=('veg_bark_fir', .009), winter=[.15, .7]),
    grass_green_a=lambda: grass('grass_green_a', 31, 'under', 'veg_leaf_under', 'green', .42, .5, 12, .15, F + ME), grass_green_b=lambda: grass('grass_green_b', 32, 'under', 'veg_leaf_under', 'green', .27, .4, 11, .13, F + ME, lean=.7), grass_green_c=lambda: grass('grass_green_c', 33, 'under', 'veg_leaf_under', 'green', .55, .5, 13, .16, F + ME),
    grass_short_a=lambda: grass('grass_short_a', 34, 'under', 'veg_leaf_under', 'lawn', .12, .5, 34, .24, ME + F, nc=4, wb=.0055, lean=.9, sz=1.0, winter=[1, .8]), grass_short_b=lambda: grass('grass_short_b', 37, 'under', 'veg_leaf_under', 'lawn', .09, .5, 34, .24, ME + F, nc=4, wb=.005, lean=1.1, sz=.85, winter=[1, .8]),
    grass_tall_a=lambda: grass('grass_tall_a', 35, 'under', 'veg_leaf_under', 'tall', .85, .55, 12, .20, ME, nc=6, wb=.011, lean=.25, winter=[.1, .9]), grass_tall_b=lambda: grass('grass_tall_b', 36, 'under', 'veg_leaf_under', 'tall', .95, .55, 11, .20, ME, nc=6, wb=.010, lean=.25, rgb=[1.65, 1.32, .92, .18], trans=.6, winter=[.1, .6]),
    grass_dry_a=lambda: grass('grass_dry_a', 41, 'dry', 'veg_leaf_dry', 'dry', .42, .5, 13, .10, D + ME, lean=.5, trans=.55, winter=[.15, 0]), grass_dry_b=lambda: grass('grass_dry_b', 42, 'dry', 'veg_leaf_dry', 'dry', .28, .4, 11, .09, D + ME, lean=.8, trans=.55, winter=[.4, 0]), grass_dry_c=lambda: grass('grass_dry_c', 43, 'dry', 'veg_leaf_dry', 'dry', .60, .5, 15, .12, D + ME, lean=.4, trans=.55, winter=[.1, 0]),
    flowers_daisy=lambda: flowers('flowers_daisy', 51, 'daisies', 'daisy', .34, 7, ME, .042), flowers_yellow=lambda: flowers('flowers_yellow', 52, 'yellows', 'yellow', .32, 8, ME, .036), flowers_lupine=lambda: flowers('flowers_lupine', 53, 'lupine', None, .62, 6, ME),
    reeds_a=lambda: reeds('reeds_a', 61, 1.35, 22, 0, ['lake', 'creek']), reeds_b=lambda: reeds('reeds_b', 62, 1.75, 20, 4, ['lake']),
    moss_clump=lambda: moss('moss_clump', 71, ['forest', 'creek']), moss_clump_b=lambda: moss('moss_clump_b', 76, ['forest', 'creek'], 7), pine_litter=lambda: litter('pine_litter', 72, 'needles0', F), pine_litter_b=lambda: litter('pine_litter_b', 73, 'needles1', F), leaf_litter=lambda: litter('leaf_litter', 74, 'leaves0', ['meadow']), leaf_litter_aspen=lambda: litter('leaf_litter_aspen', 75, 'leaves1', ['meadow', 'creek']),
    **{f'oak_{q}{x}': (lambda q=q, x=x, z=z: oak(f'oak_{q}{x}', *z, bare=bool(x))) for q, z in dict(a=(301, 12.6, 14.0, .40), b=(304, 10.6, 11.4, .32), c=(303, 8.0, 8.2, .22)).items() for x in ('', '_bare')},
    aspen_a=lambda: aspen('aspen_a', 401, 15.5, 2.3), aspen_b=lambda: aspen('aspen_b', 402, 12.0, 2.0), aspen_c=lambda: aspen('aspen_c', 403, 8.0, 1.5, nb=34, clear=.25), aspen_a_bare=lambda: aspen('aspen_a_bare', 401, 15.5, 2.3, True), aspen_b_bare=lambda: aspen('aspen_b_bare', 402, 12.0, 2.0, True), aspen_c_bare=lambda: aspen('aspen_c_bare', 403, 8.0, 1.5, True, 34, .25),
    juniper_a=lambda: juniper('juniper_a', 501, 4.4, 1), juniper_b=lambda: juniper('juniper_b', 502, 3.3, 3), juniper_c=lambda: juniper('juniper_c', 503, 2.2, 3),
    shrub_sage_a=lambda: bush('shrub_sage_a', 81, 'dry', 'sage', .70, .55, 20, D, stems=('veg_bark_juniper', .008), base=.12, mat=dict(rough=.8, trans=.3)), shrub_sage_b=lambda: bush('shrub_sage_b', 82, 'dry', 'sage', .45, .38, 13, D, base=.05, mat=dict(rough=.8, trans=.3)), shrub_creosote=lambda: bush('shrub_creosote', 83, 'dry', 'creosote', 1.45, .9, 24, D, base=.22, spread=.6, stems=('veg_bark_juniper', .008), dead=2), shrub_manzanita=lambda: bush('shrub_manzanita', 84, 'dry', 'manza', 1.15, .85, 34, D + ['creek'], base=.55, stems=('veg_bark_manzanita', .014), dead=1))
def later(f): return lambda: f(__import__('desert'))
SPEC.update(joshua_a=later(lambda d: d.joshua('joshua_a', 601, 5.2, .24, 4, save)), joshua_b=later(lambda d: d.joshua('joshua_b', 602, 3.6, .17, 3, save, .5)), joshua_c=later(lambda d: d.joshua('joshua_c', 605, 2.2, .12, 1, save, .75)), saguaro_a=later(lambda d: d.saguaro('saguaro_a', 611, 6.4, .24, 4, save)), saguaro_b=later(lambda d: d.saguaro('saguaro_b', 612, 4.3, .20, 1, save, 14)), saguaro_c=later(lambda d: d.saguaro('saguaro_c', 613, 1.7, .15, 0, save, 14)),
    cactus_barrel=later(lambda d: d.barrel('cactus_barrel', 621, .62, .24, save)), cactus_barrel_b=later(lambda d: d.barrel('cactus_barrel_b', 622, .36, .19, save, 18)), cactus_prickly_a=later(lambda d: d.pear('cactus_prickly_a', 631, 5, 2, .24, save)), cactus_prickly_b=later(lambda d: d.pear('cactus_prickly_b', 632, 3, 2, .19, save)))
# the slim, high-crowned trees of a closed aspen grove (Colorado)
SPEC.update({f'aspen_{q}{x}': (lambda q=q, x=x, z=z: aspen(f'aspen_{q}{x}', *z[:3], bool(x), *z[3:])) for q, z in dict(d=(411, 18.2, 1.75, 34, .50), e=(414, 15.6, 1.5, 30, .54), f=(417, 12.4, 1.2, 25, .46)).items() for x in ('', '_bare')})
SPEC.update({f'scruboak_{q}{x}': (lambda q=q, x=x, z=z: oak(f'scruboak_{q}{x}', *z[:4], bare=bool(x), fork=.10, nl=8, nt=z[4], sz=z[5], na=z[6], minr=(.010, .022, .045), biomes=('redrock',), bark='bark_juniper')) for q, z in dict(a=(701, 3.7, 4.0, .060, 330, .92, 700), b=(704, 2.5, 3.2, .045, 230, .80, 480)).items() for x in ('', '_bare')})  # Gambel oak: waist to twice head high, many stems, in thickets
def far(src, name, reach=170, **more):   # a grass for the far side of a meadow: the simplest forms of an existing one, drawn to `reach` metres instead of 45
    import json, shutil; raw = CACHE / 'raw'; shutil.copy(raw / f'{src}.glb', raw / f'{name}.glb'); j = json.loads((raw / f'{src}.json').read_text()); j.update(name=name, lod=[2, 70, reach], far=reach, **more); (raw / f'{name}.json').write_text(json.dumps(j) + '\n'); print(name, 'from', src)
SPEC.update(grass_far_a=lambda: far('grass_dry_a', 'grass_far_a'), grass_far_b=lambda: far('grass_tall_a', 'grass_far_b', winter=[.96, .9]), grass_far_c=lambda: far('grass_green_c', 'grass_far_c', winter=[.96, .9]))
if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['list']: print(' '.join(SPEC)); sys.exit()
    for n in (SPEC if a == ['all'] else a): SPEC[n]()
