"""Joshua trees and cacti (used by plants.py)."""
import numpy as np
from veglib import *
from trees import pickc
UP = V(0, 1, 0); RNG = np.random.default_rng
def hdir(a, y=0.): return V(np.cos(a), y, np.sin(a))
def ribbed(M, mat, P, R, ribs, sub, depth, vl, cap=True, phase=0., flex=0.):
    """fluted stem along P: `sub` sides per rib, crest at u = .5 of each rib tile"""
    P = np.asarray(P, float); R = np.asarray(R, float); n = len(P); T = norm(np.gradient(P, axis=0)); x = basis(T[0], V(0, 0, 1) if abs(T[0][1]) > .7 else V(0, 1, 0))[0]; X = []
    for t in T: x = norm(x - t * np.dot(x, t)); X.append(x)
    X = np.array(X); Z = np.cross(X, T); m = ribs * sub; a = np.linspace(0, 2 * np.pi, m + 1); u = a / (2 * np.pi) * ribs; cr = np.sin(np.pi * u) ** 2 if sub > 1 else np.ones(m + 1) * .5; pro = 1 - depth + depth * np.sqrt(cr + 1e-6); O = X[:, None] * np.cos(a)[None, :, None] + Z[:, None] * np.sin(a)[None, :, None]
    pos = P[:, None] + O * (R[:, None] * pro[None])[..., None]; du = np.gradient(pos, axis=1); du[:, 0] = du[:, -1] = pos[:, 1] - pos[:, -2]; dv = np.gradient(pos, axis=0); N = np.cross(dv, du); N = np.where((N * O).sum(-1, keepdims=True) + (N * T[:, None]).sum(-1, keepdims=True) * .3 < 0, -N, N); N = norm(N + 1e-9 * O); N[-1] = norm(T[-1] * .8 + O[-1] * .3) if cap else N[-1]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; uv = np.stack(np.broadcast_arrays(u[None], (L / vl)[:, None]), -1); k = m + 1; i = (np.arange(n - 1)[:, None] * k + np.arange(m)[None]).ravel(); f = np.concatenate([np.stack([i, i + k, i + 1], 1), np.stack([i + 1, i + k, i + k + 1], 1)]); c0 = len(M.m.get(mat, {}).get('p', [])) if False else None
    M.add(mat, pos.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2), f, flex, phase); return pos, O, pro
def shade(m, H, ground=.55, skyb=.45):
    m.bake()
    for q in m.m.values(): y = np.clip(q['p'][:, 1] / (H * .25), 0, 1); q['c'][:, 0] *= lerp(ground, 1, y); q['c'][:, 3] = np.clip(skyb + (1 - skyb) * q['n'][:, 1] * 1.4, 0, 1)
    return m
def stem_curve(p, d0, d1, out, up, n):
    """arm: leaves sideways, turns up in an elbow, then climbs"""
    k = np.linspace(0, 1, 6)[:, None]; r = out; el = p + d0 * (np.sin(k * np.pi / 2) * r) + UP * ((1 - np.cos(k * np.pi / 2)) * r * .8); top = el[-1] + (UP + d1) * np.linspace(up / n, up, n)[:, None]; return np.r_[el, top]
def dome(R0, P, r, foot=1.0):
    """radii along P, closing in a dome at the tip"""
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.clip((L[-1] - L) / (r * 1.25), 0, 1); return r * np.sqrt(np.clip(1 - (1 - t) ** 2, .0004, 1)) * np.where(L < r * 1.5, lerp(foot, 1, L / (r * 1.5)), 1)
def refine(P, r):
    """extra rings near the tip for the dome"""
    d = norm(P[-1] - P[-2]); e = P[-1]; k = np.array([1.0, .68, .42, .2, .06, 0]) * r * 1.2; L = np.linalg.norm(P - e, axis=1); return np.r_[P[L > r * 1.45], e - d * k[:, None]]
def saguaro(name, seed, H, r, arms, save, ribs=16):
    M = [Mesh() for _ in range(3)]; mt = 'veg_bark_saguaro'; A = atlas('dry')
    for k, (sub, st, rb) in enumerate(((2, .32, ribs), (2, .9, ribs // 2), (1, 2.2, 7))):
        rng = RNG(seed); tr = np.array([[.03 * np.sin(y * .7), y, .03 * np.cos(y * .5)] for y in np.linspace(-.15, H, max(4, int(H / st)))]); S = [(tr, r, .78)]; a = rng.uniform(0, 6.28)
        for i in range(arms): a += 2.2 + rng.normal(0, .45); y = H * rng.uniform(.34, .58); up = H * rng.uniform(.18, .46); o = r + rng.uniform(.30, .50); ra = r * rng.uniform(.62, .78); d = hdir(a); S.append((stem_curve(V(0, y, 0) + d * r * .5, d, hdir(a, 0) * rng.uniform(-.02, .06), o, up, max(2, int(up / st))), ra, .7))
        for P, rr, foot in S:
            Q = refine(P, rr) if k < 2 else np.r_[P[[0, len(P) // 2]], refine(P, rr)[[-6, -4, -1]]]; pos, O, pro = ribbed(M[k], mt, Q, dome(0, Q, rr, foot), rb, sub, .17, .40)
            if k == 0:   # spines standing out along the crests
                c = A['spinestrip']; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
                for j in range(rb): p = pos[:, j * 2 + 1]; o = O[:, j * 2 + 1]; strip3d(M[0], 'veg_leaf_dry', c, p - o * .004, o, L / .40, .034)
    [shade(m, H) for m in M]; save(name, M, 'cactus', ['desert'], {mt: dict(rough=.75), 'veg_leaf_dry': dict(trans=.2, normal=0, edge=.25, rough=.6)})
def strip3d(M, mat, cell, P, O, t, w):
    """a strip of an atlas cell standing on the line P in direction O, repeated along the line (each quad takes one piece of the cell)"""
    u0, v0, u1, v1 = cell['uv']; n = len(P); p, uv, f, nn = [], [], [], []
    for i in range(n - 1):
        if np.linalg.norm(P[i + 1] - P[i]) < .02: continue
        a = t[i] % 1; l = min(1 - 1e-3, t[i + 1] - t[i]); a = min(a, 1 - l); b = len(p); p += [P[i], P[i] + O[i] * w, P[i + 1] + O[i + 1] * w, P[i + 1]]; uv += [[u0, lerp(v0, v1, a)], [u1, lerp(v0, v1, a)], [u1, lerp(v0, v1, a + l)], [u0, lerp(v0, v1, a + l)]]; nn += [O[i], O[i], O[i + 1], O[i + 1]]; f += [[b, b + 1, b + 2], [b, b + 2, b + 3]]
    if p: M.add(mat, np.array(p), np.array(nn), np.array(uv), np.array(f))
def barrel(name, seed, H, r, save, ribs=20):
    M = [Mesh() for _ in range(3)]; mt = 'veg_bark_barrel'; A = atlas('dry')
    for k, (sub, n, rb) in enumerate(((2, 11, ribs), (2, 6, 10), (1, 4, 6))):
        y = (1 - np.cos(np.linspace(0, np.pi, n))) / 2; P = np.stack([0 * y, y * H * 1.06 - H * .08, 0 * y], 1); R = r * np.sqrt(np.clip(1 - np.abs(y * 2 - .96) ** 2.6 / 1.12, .0008, 1)); R[0] = r * .8; pos, O, pro = ribbed(M[k], mt, P, R, rb, sub, .14, .20)
        if k == 0:
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
            for j in range(rb): o = norm(O[:, j * 2 + 1] + UP * (y * 2 - 1)[:, None] * .8); strip3d(M[0], 'veg_leaf_dry', A['spinestrip'], pos[:, j * 2 + 1] - o * .005, o, L / .30, .05)
            rng = RNG(seed)
            for i in range(7): a = i * .9; M[0].card('veg_leaf_dry', A['bloom'], hdir(a) * r * .38 + UP * H * .955 - hdir(a) * .02, norm(hdir(a) + UP * .35), hdir(a + 1.57), .05)
    [shade(m, H, .6) for m in M]; save(name, M, 'cactus', ['desert'], {mt: dict(rough=.7), 'veg_leaf_dry': dict(trans=.25, normal=0, edge=.2, rough=.6, rgb=[1.1, .75, .6, .1])}, lod=[7, 20, 45], far=90)
def pad(M, mt, base, d, face, L, W, T, seg, rings):
    """one prickly pear pad: obovate, flat; d = growing direction, face = flat side"""
    y = norm(d); z = norm(face - y * np.dot(face, y)); x = np.cross(y, z); t = np.linspace(0, 1, rings + 1); w = np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1)) * (.62 + .42 * t); w[0] = .18; w[-1] = .02; a = np.linspace(0, 2 * np.pi, seg + 1); ca, sa = np.cos(a), np.sin(a); prof = np.sign(sa) * np.abs(sa) ** .8
    P = base + y * (t * L)[:, None, None] + (x[None, None] * (ca[None] * (w * W / 2)[:, None])[..., None]) + z[None, None] * (prof[None] * (np.sqrt(w) * T / 2)[:, None])[..., None]; N = norm(x * ca[None, :, None] * .25 + z * prof[None, :, None] + y * (t * 2 - 1)[:, None, None] * .3); uv = np.stack(np.broadcast_arrays((ca[None] * (w * W / 2)[:, None]) / .16 + (sa < 0) * .37, (t * L)[:, None] / .16), -1); k = seg + 1; i = (np.arange(rings)[:, None] * k + np.arange(seg)[None]).ravel(); M.add(mt, P.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2), np.concatenate([np.stack([i, i + 1, i + k], 1), np.stack([i + 1, i + k + 1, i + k], 1)])); return P
def pear(name, seed, n0, gen, L0, save, fruit=8):
    rng = RNG(seed); PD = []; a = rng.uniform(0, 6)
    def grow(b, d, f, L, g):
        PD.append((b, d, f, L, g)); 
        if g >= gen: return
        x = np.cross(d, f)
        for _ in range(int(rng.integers(1, 4)) if g else int(rng.integers(2, 4))): s = rng.uniform(-1, 1); e = norm(d * (1.0 - .35 * abs(s)) + x * s * .85 + UP * .3); q = b + d * L * (.96 - .22 * s * s) + x * s * L * .33; grow(q, e, norm(f + rng.normal(0, .55, 3)), L * rng.uniform(.78, .98), g + 1)
    for i in range(n0): a += 2.4; grow(hdir(a) * rng.uniform(.03, .22) - UP * .03, norm(UP + hdir(a) * rng.uniform(.1, .7)), hdir(a + rng.normal(0, .6)), L0 * rng.uniform(.8, 1.1), 0)
    M = [Mesh() for _ in range(3)]; mt = 'veg_bark_pear'; A = atlas('dry'); H = max(b[1] + L for b, d, f, L, g in PD)
    for k, (sg, rg) in enumerate(((10, 6), (6, 3), (4, 2))):
        for i, (b, d, f, L, g) in enumerate(PD):
            if k == 2 and i % 2 and g: continue
            pad(M[k], mt, b, d, f, L, L * .80, L * .13, sg, rg)
            if k == 0 and g == gen:
                x = np.cross(d, f)
                for s in rng.uniform(-.8, .8, 2 if i % 2 else 0): q = b + d * L * (.99 - .2 * s * s) + x * s * L * .30; M[0].tube('veg_bark_manzanita', np.array([q - d * .01, q + (d + x * s * .5) * .018, q + (d + x * s * .5) * .042]), [.008, .013, .009], 5, .2, 1, cap=True)
            if k == 0: [M[0].card('veg_leaf_dry', A['spines'], b + d * L * v + np.cross(d, f) * L * h - f * 0, d, np.cross(d, f) * .5 + f * sg_, .055) for v, h, sg_ in ((.35, .1, .9), (.7, -.12, -.9), (.86, .12, .9))]
    [shade(m, H, .5, .5) for m in M]; save(name, M, 'cactus', ['desert'], {mt: dict(rough=.6), 'veg_leaf_dry': dict(trans=.3, normal=0, edge=.2, rough=.6)}, lod=[8, 22, 50], far=120)
def joshua(name, seed, H, r, depth, save, first=.42):
    """forks in two or three, every branch ends in a ball of stiff leaves above a sleeve of dead ones"""
    rng = RNG(seed); seg, tips = [], []
    def grow(p, d, L, r, g, f0):
        P = curve(p, d, L, 4, bend=(0, .45, 0), wob=.12, rng=rng); r1 = max(.045, r * .80); seg.append((P, r, r1, g, f0)); 
        if g >= depth or (g and rng.random() < .10): tips.append((P[-1], norm(P[-1] - P[-2]), f0)); return
        a = rng.uniform(0, 6.28); n = 3 if (g == 0 or rng.random() < .30) else 2
        for i in range(n): x, _, z = basis(norm(P[-1] - P[-2])); q = a + i * 6.283 / n + rng.normal(0, .3); th = rng.uniform(.55, 1.0); e = norm((P[-1] - P[-2]) / np.linalg.norm(P[-1] - P[-2]) * np.cos(th) + (x * np.cos(q) + z * np.sin(q)) * np.sin(th)); grow(P[-1] - e * r1 * .3, e, H * rng.uniform(.16, .25), max(.055, r1 * .82), g + 1, f0 + .008)
    grow(V(0, -.2, 0), V(.05, 1, .03), H * first + .2, r, 0, 0); M = [Mesh() for _ in range(3)]; A = atlas('dry'); jb = pickc(A, 'jblade'); lf, bk = 'veg_leaf_dry', 'veg_bark_joshua'
    for P, r0, r1, g, f in seg:
        for k in range(3): i = [np.arange(5), [0, 2, 4], [0, 4]][k]; R = np.linspace(r0, r1, 5) * (1 + (.5 * np.exp(-np.linspace(0, 1, 5) * 8) if g == 0 else 0)); M[k].tube(bk, P[i], R[i], [9, 6, 3][k], .9, 2 if g == 0 else 1, flex=f, phase=.2)
    from plants import ribbon
    for j, (p, d, f) in enumerate(tips):
        x, _, z = basis(d); S = rng.uniform(.92, 1.15)
        NB = 74 if len(tips) < 25 else 52
        for i in range(NB):
            t = i / NB; e = np.radians(lerp(86, -62, t ** .8)); a = i * 2.39996; o = d * np.sin(e) + (x * np.cos(a) + z * np.sin(a)) * np.cos(e); L = S * rng.uniform(.22, .30) * (1.1 if t < .75 else .9); b = p - d * (t * .20) + o * .02; Q = np.array([b, b + o * L * .55, b + o * L + V(0, -.02, 0)]); q = ribbon(M[0], lf, jb[0 if t < .74 else 1], Q[[0, 2]] if i % 2 else Q, .036 * S, up=norm(np.cross(o, np.cross(d + 1e-3 * x, o))), flex=(f, f + .015), phase=j / 9)
        for k, (n, s) in enumerate(((5, 1.08), (2, 1.25))):
            for i in range(n): ax = norm(d + (x * np.cos(i * 2.1) + z * np.sin(i * 2.1)) * (.35 if i else 0)); M[k + 1].card(lf, A['rosette'], p - ax * .27 * s * S, ax, np.cross(ax, hdir(i * 3.1416 / n + j)), s * S, flex=(f, f + .015))
    occ = Occ(.22, 1.0).fill([M[0]], {'veg_leaf': .30}); [shade_mesh(m, occ, nmix=.45, floor=.42, dist=1.6, up=.1) for m in M]; save(name, M, 'cactus', ['desert'], {lf: dict(trans=.25, normal=.6, edge=.12, rough=.55, rgb=[1, 1, 1, .12]), bk: dict(rough=.95)}, lod=[16, 45, 100])
