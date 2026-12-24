"""Twig sprays as real geometry (needles, leaves, stems), to be photographed into atlas cells by bake_cards.py.
Every spray grows along +Y from the origin and is seen from +Z (its upper face). Colours are linear albedo."""
import numpy as np
from veglib import V, norm, lerp, rot, basis, curve, along, smooth
class G:
    def __init__(s): s.v, s.f, s.c, s.u, s.k = [], [], [], [], 0
    def add(s, v, f, c, u=None):
        v = np.asarray(v, float).reshape(-1, 3); s.v.append(v); s.f.append(np.asarray(f, int).reshape(-1, 3) + s.k); s.c.append(np.broadcast_to(np.asarray(c, float), (len(v), 3)).copy()); s.u.append(np.full((len(v), 2), -1.) if u is None else np.asarray(u, float).reshape(-1, 2)); s.k += len(v)
    def merge(s, o, M=np.eye(3), t=(0, 0, 0), sc=1.0, tint=1.0):
        v, f, c, u = o.arrays(); s.add(v * sc @ np.asarray(M).T + np.asarray(t), f, c * tint, u)
    def arrays(s): return np.concatenate(s.v), np.concatenate(s.f), np.concatenate(s.c), np.concatenate(s.u)
def blades(g, base, d, L, w, col, tip=None, droop=0., rng=None, segs=3, nrm=None, taper=(0.75, 1.0, 0.8, 0.12)):
    """flat tapered blades (needles, grass): arrays of base, direction, length; droop bends them down (-Y world is not down here: droop is a vector per unit length squared)"""
    N = len(base); base = np.asarray(base, float); d = norm(d); L = np.broadcast_to(np.asarray(L, float), N); w = np.broadcast_to(np.asarray(w, float), N); droop = np.broadcast_to(np.asarray(droop, float), (N, 3))
    r = rng.normal(size=(N, 3)) if nrm is None else np.broadcast_to(np.asarray(nrm, float), (N, 3)) + rng.normal(size=(N, 3)) * .25; x = norm(np.cross(d, r)); col = np.broadcast_to(np.asarray(col, float), (N, 3)); tip = col if tip is None else np.broadcast_to(np.asarray(tip, float), (N, 3))
    P, C = [], []; tp = np.interp(np.linspace(0, 1, segs + 1), np.linspace(0, 1, len(taper)), taper)
    for j in range(segs + 1):
        t = j / segs; c = base + d * (L * t)[:, None] + droop * (L * t * t)[:, None]
        for sgn in (-1, 1): P.append(c + x * (sgn * w * tp[j] / 2)[:, None]); C.append(lerp(col, tip, t))
    P = np.stack(P, 1).reshape(-1, 3); C = np.stack(C, 1).reshape(-1, 3); q = np.array([[2 * j, 2 * j + 1, 2 * j + 3, 2 * j, 2 * j + 3, 2 * j + 2] for j in range(segs)]).reshape(-1, 3)
    g.add(P, (q[None] + np.arange(N)[:, None, None] * 2 * (segs + 1)).reshape(-1, 3), C)
def stem(g, P, R, col, sides=5, rng=None, var=.25):
    P = np.asarray(P, float); n = len(P); R = np.broadcast_to(np.asarray(R, float), n); T = norm(np.gradient(P, axis=0)); x = basis(T[0], (0.1, 0.2, 1))[0]; X = []
    for t in T: x = norm(x - t * np.dot(x, t)); X.append(x)
    X = np.array(X); Z = np.cross(X, T); a = np.arange(sides) * 2 * np.pi / sides; p = P[:, None] + (X[:, None] * np.cos(a)[None, :, None] + Z[:, None] * np.sin(a)[None, :, None]) * R[:, None, None]
    f = [[i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + j] for i in range(n - 1) for j in range(sides)] + [[i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j] for i in range(n - 1) for j in range(sides)]
    c = np.asarray(col, float) * (1 + (rng.uniform(-var, var, (n * sides, 1)) if rng is not None else 0)); g.add(p.reshape(-1, 3), f, c)
def pick(rng, n, cols, w=None): c = np.array(cols, float); k = rng.choice(len(c), n, p=w); return c[k] * rng.uniform(.8, 1.2, (n, 1))
def leafquad(g, base, d, up, L, W, uv, tint, rng, cup=.15, curl=.1):
    """one leaf from a scanned leaf sheet: uv = (u0,v0,u1,v1), stalk end at v0; folded along the midrib and curled"""
    x, y, z = basis(d, up); u0, v0, u1, v1 = uv; P, U = [], []
    for j in range(4):
        t = j / 3
        for i in (-1, 0, 1): P.append(base + y * (L * t) + x * (i * W / 2) + z * (abs(i) * cup * W - curl * L * t * t)); U.append((lerp(u0, u1, (i + 1) / 2), lerp(v0, v1, t)))
    f = []
    for j in range(3):
        for i in range(2): a = j * 3 + i; f += [[a, a + 1, a + 4], [a, a + 4, a + 3]]
    g.add(P, f, tint, U)

# --- conifers
BARK = V(.078, .056, .041); GREY = V(.17, .155, .135)
PINE = dict(cols=[(.055, .088, .022), (.075, .112, .028), (.10, .135, .034), (.042, .070, .020)], w=[.35, .35, .15, .15], tip=(1.25, 1.2, 1.0))
def pine_shoot(g, P, rng, Ln=.175, dens=900, r=.0035, start=.12):
    """a shoot of long needles along polyline P: open brush, longer towards the end"""
    LL = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); n = max(24, int(LL * (1 - start) * dens)); s = start + (1 - start) * rng.random(n) ** .8; stem(g, P, np.linspace(r * 1.3, r, len(P)), BARK * 1.1, 5, rng)
    q = np.array([along(P, a) for a in s]); p, t = q[:, 0], q[:, 1]; a = rng.uniform(0, 2 * np.pi, n); X = np.array([basis(k, (0.1, 0.2, 1))[0] for k in t]); Z = np.cross(X, t)
    th = np.radians(lerp(62, 22, smooth(.3, 1, s)) + rng.normal(0, 9, n)); o = X * np.cos(a)[:, None] + Z * np.sin(a)[:, None]; d = t * np.cos(th)[:, None] + o * np.sin(th)[:, None]
    c = pick(rng, n, PINE['cols'], PINE['w']); old = (s < start + .2) & (rng.random(n) < .12); c[old] = V(.16, .10, .04) * rng.uniform(.7, 1.2, (old.sum(), 1))
    blades(g, p, d, Ln * rng.uniform(.7, 1.15, n), .0029, c * .8, c * V(*PINE['tip']), droop=-t * .10 + V(0, 0, -.12), rng=rng)
    e, t = along(P, 1); blades(g, np.repeat(e[None], 5, 0), t + rng.normal(0, .12, (5, 3)), .022, .006, V(.20, .15, .08), rng=rng)
def pine_cluster(rng, L=.42, n=9, spread=1.1, Ln=.175):
    g = G(); P = curve((0, 0, 0), (rng.normal(0, .12), 1, rng.normal(0, .12)), L, 6, wob=.07, rng=rng); stem(g, P, np.linspace(.009, .004, 7), BARK, 6, rng)
    pine_shoot(g, curve(P[-1], norm(P[-1] - P[-2]), .2, 4, wob=.05, rng=rng), rng, Ln, start=.0); a0 = rng.uniform(0, 6.28)
    for i in range(n):
        s = lerp(.12, .98, (i + rng.uniform(0, .6)) / n); p, t = along(P, s); a = a0 + i * 2.4 + rng.normal(0, .3); x, _, z = basis(t, (0.1, 0.2, 1)); th = np.radians(rng.uniform(38, 62)) * spread
        d = t * np.cos(th) + (x * np.cos(a) + z * np.sin(a)) * np.sin(th); pine_shoot(g, curve(p, d, rng.uniform(.18, .32) * (1.15 - .4 * s), 5, bend=(0, .45, 0), wob=.05, rng=rng), rng, Ln)
    return g
def turned(g, M, t=(0, 0, 0), sc=1.): o = G(); o.merge(g, M, t, sc); return o
def pine_bough(rng, L=2.3, n=13):
    g = G(); P = curve((0, 0, 0), (0, 1, 0), L, 9, wob=.06, rng=rng); stem(g, P, np.linspace(.017, .007, 10), BARK, 6, rng); subs = [pine_cluster(rng, .32, 8) for _ in range(4)]
    for i in range(n):
        s = lerp(.26, 1.0, i / (n - 1)); p, t = along(P, s); side = 1 if i % 2 else -1; th = np.radians(rng.uniform(35, 65)) * (1 - .8 * smooth(.85, 1, s)); d = norm(V(side * np.sin(th), np.cos(th), rng.normal(0, .25))); l = (1 - s) * .36 * L * rng.uniform(.6, 1.1) + .04
        Q = curve(p, d, max(l, .06), 4, wob=.06, rng=rng); stem(g, Q, np.linspace(.009, .005, 5), BARK, 5, rng); ax = np.cross(V(0, 1, 0), norm(Q[-1] - Q[-2])); an = np.arcsin(np.clip(np.linalg.norm(ax), 0, 1)); g.merge(subs[i % 4], rot(ax if np.linalg.norm(ax) > 1e-3 else V(0, 0, 1), an) @ rot(V(0, 1, 0), rng.uniform(0, 6.28)), Q[-1], rng.uniform(.8, 1.05))
    return g
def dead_branch(rng, L=1.0, n=9, depth=2, r=.008):
    g = G()
    def go(p, d, L, r, k):
        P = curve(p, d, L, 6, wob=.16, rng=rng); stem(g, P, np.linspace(r, r * .35, 7), GREY * rng.uniform(.8, 1.15), 5, rng)
        if k:
            for i in range(n if k == depth else 4): s = rng.uniform(.25, .95); q, t = along(P, s); th = rng.uniform(.5, 1.1) * rng.choice([-1, 1]); go(q, rot(V(0, 0, 1), th) @ t + V(0, 0, rng.normal(0, .3)), L * rng.uniform(.25, .5) * (1.1 - .5 * s), r * .5, k - 1)
    go(V(0, 0, 0), V(0, 1, 0), L, r, depth); return g
FIR = dict(cols=[(.036, .068, .020), (.048, .086, .024), (.062, .102, .030), (.030, .056, .019)], w=[.35, .35, .15, .15])
def fir_twig(g, P, rng, Ln=.024, dens=950, new=.35, flat=.6, cols=FIR, w=.0025):
    """short stiff needles all around the twig, combed to the sides and upwards; the last part is this year's paler growth"""
    LL = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); n = max(20, int(LL * dens)); s = rng.random(n); stem(g, P, np.linspace(.0032, .0016, len(P)), V(.13, .085, .045), 4, rng)
    q = np.array([along(P, a) for a in s]); p, t = q[:, 0], q[:, 1]; a = rng.uniform(0, 2 * np.pi, n); up = V(0, 0, 1); x = norm(np.cross(t, up)); z = np.cross(x, t); o = x * (np.cos(a) * 1.0)[:, None] + z * (np.sin(a) * flat + .18)[:, None]
    th = np.radians(58 - 26 * smooth(.85, 1, s) + rng.normal(0, 8, n)); d = t * np.cos(th)[:, None] + norm(o) * np.sin(th)[:, None]; c = pick(rng, n, cols['cols'], cols['w']); nw = smooth(1 - new, 1 - new * .4, s)[:, None] * rng.uniform(.4, 1); c = c * (1 - nw) + c * V(1.75, 1.6, 1.25) * nw
    blades(g, p, d, Ln * rng.uniform(.8, 1.15, n) * (1 - .35 * smooth(.9, 1, s)), w, c * .85, c * 1.12, rng=rng, segs=2, taper=(.9, 1, .35))
def fir_spray(rng, L=1.0, gap=.056, ratio=.46, droop=.0, wob=.03, Ln=.026, sub=True, cols=FIR, dens=950, w=.0025):
    g = G(); P = curve((0, 0, 0), (0, 1, 0), L, 10, bend=(rng.normal(0, .1), 0, -.1), wob=wob, rng=rng); stem(g, P, np.linspace(.0065, .002, 11), V(.13, .09, .055), 5, rng); fir_twig(g, P[3:], rng, Ln, cols=cols, dens=dens, w=w); s = .07; side = 1
    while s < .97:
        p, t = along(P, s); th = np.radians(rng.uniform(44, 58)); d = rot(V(0, 0, 1), -side * th) @ t + V(0, 0, rng.normal(-.04, .08)); l = L * ratio * (smooth(-.12, .22, s) * (1.02 - s) ** .8) * rng.uniform(.72, 1.12) + .03
        Q = curve(p, d, l, 6, bend=V(0, .35, -.12 - droop), wob=.035, rng=rng); fir_twig(g, Q, rng, Ln, cols=cols, dens=dens, w=w)
        if sub and l > .16:
            for u in np.arange(.18, .88, .062 / l): sd = 1 if rng.random() < .5 else -1; qp, qt = along(Q, u); fir_twig(g, curve(qp, rot(V(0, 0, 1), sd * np.radians(48)) @ qt + V(0, 0, rng.normal(0, .1)), l * .36 * (1.05 - u) * rng.uniform(.6, 1.1) + .015, 3, bend=(0, .3, -.1), rng=rng), rng, Ln, cols=cols, dens=dens, w=w)
        side = -side; s += gap / L * rng.uniform(.7, 1.15) * .72
    return g
def fir_curtain(rng, W=1.1, n=22, H=.40, cols=FIR):
    """a branch seen from the side: axis along +Y (outwards), twigs hanging towards -X (down)"""
    g = G(); P = curve((0, 0, 0), (0, 1, 0), W, 8, wob=.03, rng=rng); stem(g, P, np.linspace(.008, .003, 9), V(.13, .09, .055), 5, rng); fir_twig(g, P[2:], rng, cols=cols)
    for i in range(n):
        s = lerp(.08, .98, (i + rng.uniform(0, .8)) / n); p, t = along(P, s); l = H * (1 - .45 * s) * rng.uniform(.35, 1.0); d = norm(V(-1, rng.uniform(.35, 1.0), rng.normal(0, .25))); Q = curve(p, d, l, 6, bend=(-.9, 0, 0), wob=.05, rng=rng); fir_twig(g, Q, rng, cols=cols)
        for u in (.3, .5, .7): qp, qt = along(Q, u); fir_twig(g, curve(qp, norm(qt + V(-.1, rng.choice([-1, 1]) * .8, rng.normal(0, .3))), l * .3 * (1.1 - u), 3, bend=(-.8, 0, 0), rng=rng), rng, cols=cols)
        if i % 3 == 0: fir_twig(g, curve(p, norm(V(.55, 1, rng.normal(0, .3))), l * .4, 3, rng=rng), rng, cols=cols)
    return g
def fir_bough(rng, L=2.6, n=15, cols=FIR, ratio=.5):
    g = G(); P = curve((0, 0, 0), (0, 1, 0), L, 9, wob=.03, rng=rng); stem(g, P, np.linspace(.013, .005, 10), V(.10, .075, .05), 6, rng); subs = [fir_spray(rng, 1.0, sub=k < 2, cols=cols, dens=800, w=.0036) for k in range(4)]
    for i in range(n):
        s = lerp(.10, .93, i / (n - 1)); p, t = along(P, s); side = 1 if i % 2 else -1; l = L * ratio * (smooth(-.15, .25, s) * (1.03 - s) ** .85) * rng.uniform(.8, 1.12) + .12; g.merge(subs[i % 4], rot(V(0, 0, 1), -side * np.radians(rng.uniform(42, 56))) @ rot(V(0, 1, 0), rng.normal(0, .25)), p, l)
    p, t = along(P, .80); g.merge(subs[0], np.eye(3), p, L * .24); return g

# --- what each atlas holds: name -> dict(size, cells={name: (px x, px y, px w, px h, metres (x0,x1,y0,y1), builder)})
def pine_atlas():
    c = {}; m = (-.42, .42, -.03, .81)
    for i in range(4): c[f'side{i}'] = (i * 512, 0, 512, 512, m, lambda i=i: pine_cluster(np.random.default_rng(10 + i), .44, 8 + i % 3))
    for i in range(2): c[f'front{i}'] = (i * 512, 512, 512, 512, (-.42, .42, -.42, .42), lambda i=i: turned(pine_cluster(np.random.default_rng(20 + i), .30, 10, 1.25), rot(V(1, 0, 0), np.pi / 2), (0, 0, -.2)))
    for i in range(3): c[f'bough{i}'] = (i * 512, 1024, 512, 1024, (-.92, .92, -.05, 2.95), lambda i=i: pine_bough(np.random.default_rng(30 + i), 2.2, 19 + i))
    c['dead0'] = (1536, 1024, 512, 1024, (-.5, .5, -.02, 1.98), lambda: dead_branch(np.random.default_rng(41), 1.75, 13, 2, .013)); c['dead1'] = (1024, 512, 512, 512, (-.45, .45, -.02, .88), lambda: dead_branch(np.random.default_rng(43), .8, 10, 2, .008))
    c['tip'] = (1536, 512, 512, 512, (-.42, .42, -.04, .80), lambda: pine_cluster(np.random.default_rng(45), .42, 9, .7)); return dict(size=2048, cells=c)
def fir_atlas():
    c = {}
    for i in range(3): c[f'spray{i}'] = (i * 512, 0, 512, 1024, (-.33, .33, -.02, 1.11), lambda i=i: fir_spray(np.random.default_rng(50 + i), 1.05, ratio=.42 + .03 * i))
    for i in range(2): c[f'bough{i}'] = (i * 512, 1024, 512, 1024, (-.85, .85, -.04, 2.96), lambda i=i: fir_bough(np.random.default_rng(60 + i), 2.7, 16))
    c['side0'] = (1024, 1024, 512, 1024, (-.36, .12, -.02, 1.16), lambda: fir_curtain(np.random.default_rng(70))); c['side1'] = (1536, 1024, 512, 1024, (-.36, .12, -.02, 1.16), lambda: fir_curtain(np.random.default_rng(71), n=26))
    c['spray3'] = (1536, 0, 512, 512, (-.24, .24, -.02, .46), lambda: fir_spray(np.random.default_rng(80), .43, ratio=.5, sub=False)); c['dead'] = (1536, 512, 512, 512, (-.45, .45, -.02, .88), lambda: dead_branch(np.random.default_rng(81), .85, 12, 2, .007)); return dict(size=2048, cells=c)
ATLASES = dict(pine=pine_atlas, fir=fir_atlas)
import sprays2; ATLASES.update(sprays2.ATLASES)
