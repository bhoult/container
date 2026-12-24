"""Atlases for broadleaved trees, forest floor, meadow and desert: sprays built from scanned leaves and blades (leafsheet.png) or modelled ones."""
import json, numpy as np
from veglib import V, norm, lerp, rot, basis, curve, along, smooth, CACHE
from sprays import G, blades, stem, pick, dead_branch, turned, fir_twig
MEAN = json.loads((CACHE / 'leafsheet.json').read_text()); SHEET = str(CACHE / 'leafsheet.png'); TILE = {n: i for i, n in enumerate(['LeafSet016', 'LeafSet024', 'LeafSet012', 'LeafSet022', 'Foliage001', 'Foliage002', 'LeafSet030', 'FlowerSet001', 'Foliage001:grey'])}
R = dict(  # rectangles in each sheet, y down; leaves have their stalk at the bottom except where `side` says the stalk is on the right
    LeafSet016=[(.047, .035, .258, .453), (.336, .047, .59, .422), (.66, .059, .93, .422), (.035, .559, .316, .941), (.383, .57, .621, .93)], LeafSet024=[(.391, .004, .605, .32), (.047, .008, .285, .324), (.719, .008, .945, .32), (.719, .34, .938, .656), (.051, .344, .277, .652), (.391, .352, .613, .656), (.051, .676, .273, .984)],
    LeafSet012=[(.109, .062, .406, .188), (.602, .062, .898, .188), (.094, .293, .398, .449), (.586, .297, .891, .449), (.062, .547, .438, .715), (.562, .547, .941, .715)], LeafSet022=[(.406, .039, .586, .461), (.742, .055, .902, .445), (.715, .523, .898, .949), (.414, .539, .586, .957)],
    Foliage001=[(.148, .059, .18, .902), (.211, .086, .289, .902), (.035, .098, .09, .902), (.34, .098, .371, .898), (.426, .109, .484, .902), (.73, .109, .777, .906), (.539, .113, .57, .906), (.629, .141, .695, .906)], Foliage002=[(.832, .086, .887, .957), (.38, .11, .452, .957), (.60, .11, .71, .957), (.085, .13, .20, .965)],
    LeafSet030=[(.02, .05, .24, .2), (.26, .05, .47, .2), (.505, .05, .695, .2), (.75, .05, .935, .2), (.02, .3, .24, .435), (.26, .3, .47, .435), (.505, .56, .695, .68)], FlowerSet001=[(.359, .156, .629, .449), (.055, .16, .324, .426), (.691, .164, .945, .422), (.031, .508, .352, .832), (.379, .551, .645, .812)])
R['Foliage001:grey'] = R['Foliage001']
def uvrect(sheet, k):
    x0, y0, x1, y1 = R[sheet][k % len(R[sheet])]; i = TILE[sheet]; ox, oy = i % 4, i // 4; return (ox + x0) / 4, 1 - (oy + y1) / 3, (ox + x1) / 4, 1 - (oy + y0) / 3   # u0, v bottom, u1, v top
def tint(sheet, target): return np.array(target, float) / np.array(MEAN[sheet])
def aspect(sheet, k): x0, y0, x1, y1 = R[sheet][k % len(R[sheet])]; return (x1 - x0) / (y1 - y0)
def leaf(g, sheet, k, base, d, up, L, col, rng, cup=.12, curl=.15, segs=3, W=None, side=False):
    x, y, z = basis(d, up); u0, v0, u1, v1 = uvrect(sheet, k); a = aspect(sheet, k); W = W or L * (1 / a if side else a); P, U = [], []
    for j in range(segs + 1):
        t = j / segs
        for i in (-1, 0, 1):
            P.append(base + y * (L * t) + x * (i * W / 2) + z * (abs(i) * cup * W - curl * L * t * t)); s = (i + 1) / 2; U.append((lerp(u1, u0, t), lerp(v0, v1, s)) if side else (lerp(u0, u1, s), lerp(v0, v1, t)))
    f = [[j * 3 + i + a_, j * 3 + i + b, j * 3 + i + c] for j in range(segs) for i in range(2) for a_, b, c in ((0, 1, 4), (0, 4, 3))]; g.add(P, f, col, U)
def strip(g, sheet, k, P, W, col, face=(0, 0, 1), tip=None):
    """a scanned blade or stalk laid along polyline P (foot first); W its width"""
    u0, v0, u1, v1 = uvrect(sheet, k); T = norm(np.gradient(P, axis=0)); x = norm(np.cross(T, np.broadcast_to(np.asarray(face, float), T.shape))); n = len(P); q, U, C = [], [], []
    for j in range(n):
        t = j / (n - 1)
        for s in (0, 1): q.append(P[j] + x[j] * ((s - .5) * W)); U.append((lerp(u0, u1, s), lerp(v0, v1, t))); C.append(np.asarray(col) * (1 if tip is None else lerp(np.ones(3), np.asarray(tip), t)))
    g.add(q, [[2 * j + a, 2 * j + b, 2 * j + c] for j in range(n - 1) for a, b, c in ((0, 1, 3), (0, 3, 2))], np.array(C), U)
def ball(g, p, r, col, rng, n=6):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); th = np.linspace(0, np.pi, n // 2 + 2); v = np.array([[np.sin(t) * np.cos(x), np.cos(t), np.sin(t) * np.sin(x)] for t in th for x in a]) * r + p; f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(th) - 1) for j in range(n)] + [[i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(th) - 1) for j in range(n)]; g.add(v, f, col)

# --- broadleaved trees
OAKB, ASPB = V(.10, .08, .062), V(.20, .165, .12)
def leafy(rng, L, n, sub, sheet, LL, target, bark, petiole=.2, droop=.0, facing=.55, r=.006, var=.22, every=1.0):
    """a leafy branchlet: side twigs, leaves alternate and in end tufts"""
    g = G(); P = curve((0, 0, 0), (rng.normal(0, .06), 1, 0), L, 7, wob=.07, rng=rng); stem(g, P, np.linspace(r, r * .4, 8), bark, 5, rng); tw = [(P, .35)]
    for i in range(n):
        s = lerp(.15, .95, (i + rng.uniform(0, .5)) / n); p, t = along(P, s); sd = 1 if i % 2 else -1; th = np.radians(rng.uniform(35, 65)); d = norm(rot(V(0, 0, 1), -sd * th) @ t + V(0, 0, rng.normal(0, .45))); l = L * sub * (1.1 - .65 * s) * rng.uniform(.7, 1.15); Q = curve(p, d, l, 5, bend=(0, .3 - droop, 0), wob=.09, rng=rng); stem(g, Q, np.linspace(r * .6, r * .25, 6), bark, 4, rng); tw.append((Q, .12))
    tn = tint(sheet, target)
    for Q, s0 in tw:
        l = np.linalg.norm(np.diff(Q, axis=0), axis=1).sum(); m = max(3, int(l / (LL * .42) * every)); a0 = rng.uniform(0, 6.28)
        for j in range(m + 3):
            s = min(1, lerp(s0, 1.0, j / max(1, m - 1))); p, t = along(Q, s); x, _, z = basis(t, (0, 0, 1)); a = a0 + j * 2.4; out = norm(t * (.5 if j < m else 1.0) + x * np.cos(a) + z * np.sin(a) * .8 - V(0, droop, 0)); ll = LL * rng.uniform(.65, 1.12); q = p + out * ll * petiole
            if petiole > .15: blades(g, p[None], out[None], ll * petiole, .0014, bark * 1.4, rng=rng, segs=1, taper=(1, 1))
            up = norm(V(0, 0, 1) * facing + rng.normal(0, 1, 3) * (1 - facing)); leaf(g, sheet, int(rng.integers(9)), q, norm(out + V(0, -droop, 0) + rng.normal(0, .25, 3)), up, ll, tn * rng.uniform(1 - var, 1 + var) * np.array([rng.uniform(.88, 1.18), 1, rng.uniform(.8, 1.1)]), rng)
    return g
def bare(rng, L, col, n=12, r=.0065): 
    import sprays; old = sprays.GREY.copy(); sprays.GREY[:] = col; g = dead_branch(rng, L, n, 2, r); sprays.GREY[:] = old; return g
def big_bough(rng, L, subs, bark, n=17, w=.42):
    g = G(); P = curve((0, 0, 0), (0, 1, 0), L, 9, wob=.07, rng=rng); stem(g, P, np.linspace(.018, .006, 10), bark, 6, rng)
    for i in range(n):
        s = lerp(.18, 1.0, i / (n - 1)); p, t = along(P, s); sd = 1 if i % 2 else -1; th = np.radians(rng.uniform(35, 68)) * (1 - .85 * smooth(.85, 1, s)); d = rot(V(0, 0, 1), -sd * th) @ t; l = L * w * (1.02 - s) * rng.uniform(.5, 1); Q = curve(p, d, max(l, .05), 4, wob=.06, rng=rng); stem(g, Q, np.linspace(.009, .004, 5), bark, 4, rng); e = norm(Q[-1] - Q[-2]); an = np.arctan2(-e[0], e[1]); g.merge(subs[i % len(subs)], rot(V(0, 0, 1), an) @ rot(V(0, 1, 0), rng.normal(0, .5)), Q[-1] - e * .05, rng.uniform(.8, 1.1))
    return g
def tree_atlas(sheet, LL, target, bark, droop, petiole, seed, L=.62, n=8, sub=.5, every=1.0):
    c = {}; f = lambda s, **k: leafy(np.random.default_rng(seed + s), L, n, sub, sheet, LL, target, bark, petiole, droop, every=every, **k); m = (-.45, .45, -.05, .85)
    for i in range(4): c[f'side{i}'] = (i * 512, 0, 512, 512, m, lambda i=i: f(i))
    for i in range(2): c[f'front{i}'] = (i * 512, 512, 512, 512, (-.42, .42, -.42, .42), lambda i=i: turned(f(10 + i, facing=.3), rot(V(1, 0, 0), np.pi / 2), (0, 0, -.3)))
    for i in range(2): c[f'twig{i}'] = (1024 + i * 512, 512, 512, 512, (-.42, .42, -.02, .82), lambda i=i: bare(np.random.default_rng(seed + 20 + i), .74, bark * 1.15, 14))
    for i in range(2): c[f'bough{i}'] = (i * 512, 1024, 512, 1024, (-.95, .95, -.05, 2.95), lambda i=i: big_bough(np.random.default_rng(seed + 30 + i), 2.2, [f(40 + i * 5 + k) for k in range(3)], bark))
    for i in range(2): c[f'bareb{i}'] = (1024 + i * 512, 1024, 512, 1024, (-.95, .95, -.05, 2.95), lambda i=i: big_bough(np.random.default_rng(seed + 50 + i), 2.2, [bare(np.random.default_rng(seed + 60 + i * 5 + k), .74, bark * 1.15, 13) for k in range(3)], bark, 21))
    return dict(size=2048, cells=c, leaf=SHEET)

# --- forest floor and meadow
def frond(rng, L=.82, W=.17, pairs=21, col=(.075, .135, .030)):
    g = G(); P = curve((0, 0, 0), (0, 1, 0), L, 12, wob=.012, rng=rng); stem(g, P, np.linspace(.0035, .0008, 13), V(.12, .11, .04), 4, rng)
    for i in range(pairs):
        s = lerp(.13, .985, (i / pairs) ** .92); p, t = along(P, s); w = W * np.interp(s, [.1, .22, .4, .7, 1], [.55, .92, 1, .62, .05])
        for sd in (-1, 1):
            d = norm(rot(V(0, 0, 1), -sd * np.radians(rng.uniform(66, 74))) @ t + V(0, 0, rng.normal(-.05, .05))); Q = curve(p, d, w, 6, bend=(0, .25, -.15), wob=.02, rng=rng); stem(g, Q, .0007, V(.10, .11, .04), 3, rng); m = max(3, int(w / .0095)); ss = (np.arange(m) + .6) / m; q = np.array([along(Q, a) for a in ss]); c0 = np.array(col) * rng.uniform(.82, 1.18)
            for e in (-1, 1): dd = np.array([rot(V(0, 0, 1), e * np.radians(62)) @ k for k in q[:, 1]]); blades(g, q[:, 0], dd, (.0205 * W / .17) * (1.12 - .95 * ss) * rng.uniform(.88, 1.1, m) + .0015, .0078 * W / .17, c0 * rng.uniform(.9, 1.1, (m, 1)), c0 * 1.25, rng=rng, segs=2, nrm=(0, 0, 1), taper=(.75, 1, .3))
    return g
GRASS = (.075, .135, .030); STRAW = (.40, .31, .16)
def tuft(rng, n, r, L, target, W=.0075, lean=.35, heads=0, HL=(.7, 1.0), hcol=(.33, .26, .14), seen_from_side=True):
    """grass tuft seen from the side: +Y is up, base on y = 0"""
    g = G(); green = target[1] > target[0]; sh = 'Foliage001' if green else 'Foliage001:grey'; tn = tint(sh, target); th = tint('Foliage002', hcol)
    for i in range(n + heads):
        a = rng.uniform(0, 6.28); q = r * np.sqrt(rng.random()); b = V(np.cos(a) * q, 0, np.sin(a) * q); ln = lean * (.3 + q / r) * rng.uniform(.4, 1.3); d = norm(V(np.cos(a) * ln, 1, np.sin(a) * ln)); hd = i >= n; l = rng.uniform(*(HL if hd else L)); P = curve(b, d, l, 7, bend=V(np.cos(a), -.25, np.sin(a)) * ln * rng.uniform(.5, 1.6) * (.35 if hd else 1), wob=.03, rng=rng); fc = norm(V(rng.normal(0, .8), 0, 1))
        if hd: strip(g, 'Foliage002', int(rng.integers(4)), P, l * .058, th * rng.uniform(.8, 1.25), fc)
        else: v = rng.uniform(.7, 1.3); old = rng.random() < .1; strip(g, sh, int(rng.integers(8)), P, W * rng.uniform(.8, 1.5) * (l / .3) ** .4, tn * v * (V(2.6, 1.6, 2.2) if old and green else V(1, rng.uniform(.9, 1.05), rng.uniform(.75, 1.15))), fc, tip=(1.25, 1.12, 1.0))
    return g
def herb(rng, kind, n=7, H=.32, head=.045):
    """flower tuft from the side"""
    g = tuft(rng, 26, .10, (.08, .20), (.07, .125, .03), .009, .5); tn = tint('FlowerSet001', (.70, .64, .55) if kind == 'daisy' else (.62, .40, .03))
    for i in range(n):
        a = rng.uniform(0, 6.28); q = .11 * np.sqrt(rng.random()); h = H * rng.uniform(.65, 1.1); P = curve((np.cos(a) * q, 0, np.sin(a) * q), (np.cos(a) * .25, 1, np.sin(a) * .25), h, 5, wob=.05, rng=rng); stem(g, P, .0013, V(.08, .12, .035), 4, rng); up = norm(V(np.cos(a) * .4, .55, .75 + np.sin(a) * .2)); k = int(rng.integers(5)); d = norm(np.cross(up, V(1, 0, .1))); s = head * rng.uniform(.8, 1.15); leaf(g, 'FlowerSet001', k, P[-1] - d * s / 2, d, up, s, tn, rng, cup=-.08, curl=0)
    return g
def lupine(rng, H=.62, col=(.16, .11, .42)):
    g = G(); P = curve((0, 0, 0), (rng.normal(0, .08), 1, 0), H, 8, wob=.04, rng=rng); stem(g, P, np.linspace(.0035, .0015, 9), V(.08, .11, .04), 5, rng)
    for i in range(110):
        s = lerp(.52, 1, (i / 110) ** .9); p, t = along(P, s); a = i * 2.4; o = norm(V(np.cos(a), .35, np.sin(a))); r = .020 * (1.08 - (s - .52) / .52) ** .7; c = np.array(col) * rng.uniform(.75, 1.3) * (V(1.9, 1.9, 1.5) if rng.random() < .22 else 1); blades(g, (p + o * r * .3)[None], o[None], r * 1.25, .013 * (1.2 - s * .5), c, c * 1.5, rng=rng, segs=3, taper=(.4, 1, .9, .3))
    for i in range(9):   # palmate leaves
        s = rng.uniform(.06, .5); p, _ = along(P, s); a = rng.uniform(0, 6.28); d = norm(V(np.cos(a), .55, np.sin(a))); e = p + d * rng.uniform(.06, .13); blades(g, p[None], (e - p)[None], np.linalg.norm(e - p), .002, V(.08, .12, .04), rng=rng, segs=1, taper=(1, 1)); up = norm(d * .4 + V(0, .5, .8)); x, y, z = basis(d, up); m = 9; an = np.linspace(-2.5, 2.5, m); dd = np.array([norm(y * np.cos(q) + x * np.sin(q) + z * .15) for q in an]); blades(g, np.repeat(e[None], m, 0), dd, .048 * rng.uniform(.8, 1.1), .011, V(.075, .125, .04), V(.09, .15, .05), rng=rng, segs=3, nrm=up, taper=(.35, .9, 1, .25))
    return g
def berry(rng, target=(.058, .105, .028), L=.42, fruit=(.03, .035, .10)):
    g = leafy(rng, L, 13, .52, 'LeafSet022', .038, target, V(.10, .065, .04), .12, 0, .5, .0035, .25, 1.5); v = np.concatenate(g.v)
    for i in range(16): p = v[rng.integers(len(v))]; ball(g, p + V(0, -.006, .01), .0045, np.array(fruit) * rng.uniform(.7, 1.4), rng)
    return g
def under_atlas():
    c = {}; S = lambda k: np.random.default_rng(700 + k)
    for i in range(2): c[f'frond{i}'] = (i * 256, 0, 256, 1024, (-.20, .20, -.02, .85), lambda i=i: frond(S(i), .82, .17 + .02 * i, 20 + 2 * i))
    for i in range(8): c[f'blade{i}'] = (512 + i * 64, 0, 64, 1024, (-.5, .5, 0, 1), lambda i=i: _blade(i, GRASS))
    for i in range(2): c[f'tall{i}'] = (1024 + i * 512, 0, 512, 1024, (-.44, .44, 0, 1.12), lambda i=i: tuft(S(10 + i), 105, .17, (.35, .85), (.10, .145, .038), .0085, .22, 13))
    for i in range(2): c[f'green{i}'] = (i * 512, 1024, 512, 512, (-.42, .42, 0, .46), lambda i=i: tuft(S(20 + i), 190, .18, (.14, .42), GRASS, .0065, .38))
    for i in range(2): c[f'berry{i}'] = (1024 + i * 512, 1024, 512, 512, (-.26, .26, -.02, .50), lambda i=i: berry(S(30 + i)))
    c['daisies'] = (0, 1536, 512, 512, (-.24, .24, 0, .40), lambda: herb(S(40), 'daisy', 12)); c['yellows'] = (512, 1536, 512, 512, (-.24, .24, 0, .40), lambda: herb(S(41), 'yellow', 13, .33, .036))
    for i in range(2): c[f'lupine{i}'] = (1024 + i * 256, 1536, 256, 512, (-.17, .17, 0, .68), lambda i=i: lupine(S(50 + i)))
    for i, k in enumerate(('daisy', 'yellow')): c[k] = (1536 + i * 256, 1536, 256, 256, (-.5, .5, -.5, .5), lambda k=k: _head(k))
    c['lawn0'] = (1536, 1792, 512, 256, (-.32, .32, 0, .32 * .5), lambda: tuft(S(60), 300, .27, (.05, .135), (.07, .13, .03), .0042, .5)); return dict(size=2048, cells=c, leaf=SHEET, ao=.06)
def _blade(i, target): g = G(); sh = 'Foliage001' if target[1] > target[0] else 'Foliage001:grey'; strip(g, sh, i, np.array([[0, 0, 0], [0, .5, 0], [0, 1., 0]]), .96, tint(sh, target)); return g
def _head(k): g = G(); leaf(g, 'FlowerSet001', 0 if k == 'daisy' else 4, V(0, -.48, 0), V(0, 1, 0), V(0, 0, 1), .96, tint('FlowerSet001', (.70, .64, .55) if k == 'daisy' else (.62, .40, .03)), None, cup=0, curl=0, W=.96); return g
# --- litter: patches seen from above
def needles_patch(rng, r=.42, n=5200):
    g = G(); a = rng.uniform(0, 6.28, n); f = rng.uniform(0, 6.28, 5); q = r * (.86 + .16 * np.sin(2 * a + f[0]) + .12 * np.sin(3 * a + f[1]) + .10 * np.sin(5 * a + f[2]) + .07 * np.sin(9 * a + f[3])) * rng.random(n) ** .80; b = np.stack([np.cos(a) * q, np.sin(a) * q, rng.uniform(0, .02, n)], 1); t = rng.uniform(0, 6.28, n); blades(g, b, np.stack([np.cos(t), np.sin(t), rng.normal(0, .08, n)], 1), rng.uniform(.06, .14, n), .0022, pick(rng, n, [(.095, .050, .022), (.125, .072, .034), (.062, .036, .019), (.16, .105, .056)]), rng=rng)
    for _ in range(11): x, t = rng.uniform(-.28, .28, 2), rng.uniform(0, 6.28); g.merge(bare(rng, rng.uniform(.12, .34), V(.075, .058, .044), 4, .004), rot(V(0, 0, 1), t), (x[0], x[1], .02))
    for _ in range(4): x = rng.uniform(-.26, .26, 2); cone(g, V(x[0], x[1], .025), norm(V(rng.normal(), rng.normal(), .15)), rng)
    return g
def cone(g, p, d, rng, L=.075, R_=.024):
    n = 90; s = (np.arange(n) + .5) / n; a = np.arange(n) * 2.39996; x, y, z = basis(d, (0, 0, 1)); r = R_ * np.sin(np.pi * np.clip(s * .86 + .10, 0, 1)) ** .8; o = np.cos(a)[:, None] * x + np.sin(a)[:, None] * z; b = p + y * ((s - .5) * L)[:, None] + o * (r * .35)[:, None]; blades(g, b, norm(o + y * .55), r * .95 + .003, .013, pick(rng, n, [(.085, .050, .028), (.12, .074, .042), (.06, .035, .021)]), V(.16, .115, .075), rng=rng, segs=2, nrm=(0, 0, 1), taper=(.5, 1, .7))
def leaves_patch(rng, sheets, r=.42, n=210, gain=1.0):
    g = G()
    for i in range(n): a, q = rng.uniform(0, 6.28), r * rng.random() ** .6; sh = sheets[i % len(sheets)]; t = rng.uniform(0, 6.28); k = int(rng.integers(12)); side = sh in ('LeafSet012', 'LeafSet030'); leaf(g, sh, k, V(np.cos(a) * q, np.sin(a) * q, .002 + i * .0004), V(np.cos(t), np.sin(t), rng.normal(.02, .08)), norm(V(rng.normal(0, .25), rng.normal(0, .25), 1)), rng.uniform(.06, .105), np.ones(3) * gain * rng.uniform(.45, 1.0) * V(1, rng.uniform(.8, 1.1), rng.uniform(.7, 1.1)), rng, side=side, curl=rng.normal(0, .15), cup=rng.normal(.05, .1))
    return g
def litter_atlas():
    m = (-.55, .55, -.55, .55); S = lambda k: np.random.default_rng(900 + k); c = {f'needles{i}': (i * 512, 0, 512, 512, m, lambda i=i: needles_patch(S(i))) for i in range(2)}; c['leaves0'] = (0, 512, 512, 512, m, lambda: leaves_patch(S(5), ['LeafSet012', 'LeafSet030'], gain=.72)); c['leaves1'] = (512, 512, 512, 512, m, lambda: _aspenlitter(S(6))); return dict(size=1024, cells=c, leaf=SHEET, ao=.03, nskip=0)
def _aspenlitter(rng):
    g = G(); tn = tint('LeafSet024', (.42, .27, .04))
    for i in range(260): a, q = rng.uniform(0, 6.28), .42 * rng.random() ** .6; t = rng.uniform(0, 6.28); leaf(g, 'LeafSet024', int(rng.integers(9)), V(np.cos(a) * q, np.sin(a) * q, .002 + i * .0004), V(np.cos(t), np.sin(t), rng.normal(0, .1)), norm(V(rng.normal(0, .3), rng.normal(0, .3), 1)), rng.uniform(.04, .06), tn * rng.uniform(.35, 1.05) * V(1, rng.uniform(.65, 1.05), 1), rng, curl=rng.normal(0, .2))
    return g
# --- desert
def sage(rng, H=.55, target=(.20, .235, .165)):
    g = G(); n = 15
    for i in range(n):
        d = norm(V(rng.normal(0, .42), 1, rng.normal(0, .4))); P = curve((rng.normal(0, .03), 0, 0), d, H * rng.uniform(.6, 1.0), 7, bend=(0, .4, 0), wob=.09, rng=rng); stem(g, P, np.linspace(.006, .0015, 8), V(.16, .13, .10), 4, rng); tw = [P[2:]] + [curve(along(P, s)[0], norm(along(P, s)[1] + rng.normal(0, .6, 3)), H * .24 * rng.uniform(.6, 1.1), 4, bend=(0, .6, 0), wob=.08, rng=rng) for s in rng.uniform(.3, .92, 8)]
        for Q in tw: L = np.linalg.norm(np.diff(Q, axis=0), axis=1).sum(); m = max(16, int(L * 620)); q = np.array([along(Q, a) for a in rng.random(m) ** .8]); dd = norm(q[:, 1] * .9 + rng.normal(0, .62, (m, 3))); c = np.array(target) * rng.uniform(.7, 1.3, (m, 1)); blades(g, q[:, 0], dd, rng.uniform(.014, .026, m), .0052, c, c * 1.15, rng=rng, segs=2, taper=(.4, 1, .75))
    return g
def creosote(rng, H=.75):
    g = G()
    for i in range(7):
        d = norm(V(rng.normal(0, .5), 1, rng.normal(0, .4))); P = curve((0, 0, 0), d, H * rng.uniform(.7, 1.05), 8, bend=(0, .2, 0), wob=.10, rng=rng); stem(g, P, np.linspace(.006, .0015, 9), V(.085, .07, .06), 4, rng)
        for s in rng.uniform(.3, 1, 11):
            p, t = along(P, s); Q = curve(p, norm(t + rng.normal(0, .65, 3)), H * .24 * rng.uniform(.5, 1.1), 5, bend=(0, .4, 0), wob=.09, rng=rng); stem(g, Q, .0012, V(.10, .08, .06), 3, rng); m = 46; q = np.array([along(Q, a) for a in rng.uniform(.25, 1, m)]); c = np.array((.095, .125, .030)) * rng.uniform(.7, 1.35, (m, 1)); blades(g, q[:, 0], norm(q[:, 1] * .5 + rng.normal(0, .8, (m, 3))), rng.uniform(.008, .014, m), .0062, c, c * 1.3, rng=rng, segs=2, taper=(.5, 1, .5))
            if rng.random() < .25: ball(g, Q[-1], .0055, V(.55, .40, .04), rng)
    return g
def juniper(rng, L=.55, n=15, target=(.066, .098, .042)):
    """scale foliage: every twig ends in a brush of thin rounded green shoots"""
    g = G(); P = curve((0, 0, 0), (0, 1, 0), L, 7, wob=.10, rng=rng); stem(g, P, np.linspace(.008, .003, 8), V(.13, .10, .08), 5, rng)
    for i in range(n):
        s = lerp(.18, 1, i / (n - 1)); p, t = along(P, s); d = norm(t * .8 + rng.normal(0, .62, 3)); Q = curve(p, d, L * .40 * (1.15 - .7 * s) + .04, 5, bend=(0, .3, 0), wob=.1, rng=rng); stem(g, Q, np.linspace(.0035, .0015, 6), V(.12, .09, .06), 4, rng)
        for u in rng.uniform(.2, 1, 13):
            q, tt = along(Q, u); C = curve(q, norm(tt * .9 + rng.normal(0, .5, 3)), rng.uniform(.045, .085), 3, wob=.08, rng=rng); c = np.array(target) * rng.uniform(.75, 1.3); m = 42; k = np.array([along(C, a) for a in np.linspace(.05, 1, m)]); blades(g, k[:, 0], norm(k[:, 1] + rng.normal(0, .55, (m, 3))), rng.uniform(.010, .018, m), .0034, c * rng.uniform(.8, 1.15, (m, 1)), c * 1.35, rng=rng, segs=2, taper=(1, 1, .5))
        if i % 3 == 0: 
            for _ in range(4): ball(g, along(Q, rng.uniform(.4, 1))[0] + rng.normal(0, .015, 3), .0042, V(.13, .16, .24), rng)
    return g
def jblade(rng, col=(.13, .17, .07)):
    g = G(); P = np.array([[0, 0, 0], [0, .35, .02], [0, .7, .03], [0, 1, 0]]); v = [(-.30, 0, 0), (.30, 0, 0), (-.40, .3, 0), (.40, .3, 0), (-.26, .7, 0), (.26, .7, 0), (-.03, 1, 0), (.03, 1, 0)]; c = np.array([[.34, .30, .18]] * 2 + [col] * 4 + [[.20, .12, .07]] * 2); g.add(v, [[0, 1, 3], [0, 3, 2], [2, 3, 5], [2, 5, 4], [4, 5, 7], [4, 7, 6]], c)
    for i in range(26): y = i / 26 * .9; [g.add([(x - .02, y, .01), (x + .02, y, .01), (x + rng.normal(0, .02), min(.98, y + .3), .01)], [[0, 1, 2]], np.array(col) * rng.uniform(.7, 1.25)) for x in [rng.uniform(-.22, .22) * (1 - y * .7)]]
    return g
def spines(rng, n=16):
    g = G(); a = rng.uniform(0, 6.28, n); r = rng.uniform(.5, 1, n); blades(g, np.zeros((n, 3)), np.stack([np.cos(a), np.sin(a), rng.uniform(.1, .8, n)], 1), r * .47, .022, V(.42, .36, .26), V(.25, .18, .13), rng=rng, segs=2, taper=(1, .7, .1)); return g
def spinestrip(rng, n=15):
    """side view of a cactus crest: tufts of spines every 27 mm, pointing along +x"""
    g = G()
    for j in range(n): m = 11; a = rng.uniform(-1.25, 1.25, m); d = np.stack([np.cos(a), np.sin(a), rng.normal(0, .3, m)], 1); blades(g, np.tile([0, (j + .5) / n * .40, 0], (m, 1)) + rng.normal(0, .001, (m, 3)), d, rng.uniform(.045, .092, m), .0032, pick(rng, m, [(.42, .36, .27), (.30, .24, .17), (.50, .45, .36)]), rng=rng, segs=2, taper=(1, .8, .25))
    return g
def rosette(rng, n=130, R_=.30):
    g = G(); a = rng.uniform(0, 6.28, n); e = np.radians(rng.uniform(-35, 88, n)); d = np.stack([np.cos(e) * np.cos(a), np.sin(e), np.cos(e) * np.sin(a)], 1); c = np.array((.115, .150, .062)) * rng.uniform(.75, 1.25, (n, 1)); low = e < np.radians(-5); c[low] = V(.27, .215, .13) * rng.uniform(.7, 1.1, (low.sum(), 1)); blades(g, d * .03, d, R_ * rng.uniform(.8, 1.1, n), .016, c, c * V(1.2, 1.05, .8), rng=rng, segs=3, taper=(1, .95, .6, .06)); return g
def dry_atlas():
    c = {}; S = lambda k: np.random.default_rng(1100 + k)
    for i in range(3): c[f'juniper{i}'] = (i * 512, 0, 512, 512, (-.36, .36, -.03, .69), lambda i=i: juniper(S(i)))
    c['rosette'] = (1536, 0, 512, 512, (-.34, .34, -.24, .34), lambda: rosette(S(5)))
    for i in range(2): c[f'sage{i}'] = (i * 512, 512, 512, 512, (-.36, .36, -.01, .62), lambda i=i: sage(S(10 + i)))
    for i in range(2): c[f'creosote{i}'] = (1024 + i * 512, 512, 512, 512, (-.46, .46, -.01, .85), lambda i=i: creosote(S(20 + i)))
    for i in range(2): c[f'manza{i}'] = (i * 512, 1024, 512, 512, (-.30, .30, -.02, .58), lambda i=i: leafy(S(30 + i), .46, 10, .5, 'LeafSet022', .036, (.125, .17, .085), V(.13, .045, .028), .12, 0, .45, .0045, .22))
    for i in range(2): c[f'dry{i}'] = (1024 + i * 512, 1024, 512, 512, (-.42, .42, 0, .50), lambda i=i: tuft(S(40 + i), 170, .14, (.14, .44), STRAW, .0055, .42, 6, (.35, .48), (.42, .33, .18)))
    for i in range(8): c[f'blade{i}'] = (i * 64, 1536, 64, 512, (-.5, .5, 0, 1), lambda i=i: _blade(i, STRAW))
    for i in range(2): c[f'jblade{i}'] = (512 + i * 64, 1536, 64, 512, (-.5, .5, 0, 1), lambda i=i: jblade(S(50 + i)))
    c['dead'] = (1024, 1536, 512, 512, (-.45, .45, -.02, .88), lambda: bare(S(60), .8, V(.22, .19, .155), 13)); c['spines'] = (640, 1536, 128, 128, (-.5, .5, -.5, .5), lambda: spines(S(61))); c['spinestrip'] = (768, 1536, 128, 512, (0, .10, 0, .40), lambda: spinestrip(S(63))); c['bloom'] = (640, 1664, 128, 128, (-.5, .5, -.5, .5), lambda: _head('yellow')); c['dead2'] = (1536, 1536, 512, 512, (-.45, .45, -.02, .88), lambda: bare(S(62), .8, V(.20, .17, .135), 15)); return dict(size=2048, cells=c, leaf=SHEET, ao=.07)
ATLASES = dict(oak=lambda: tree_atlas('LeafSet016', .105, (.062, .108, .024), OAKB, .05, .08, 300, L=.60, n=8, every=1.15), aspen=lambda: tree_atlas('LeafSet024', .052, (.095, .160, .038), ASPB, .35, .55, 400, L=.62, n=9, every=.85), under=under_atlas, litter=litter_atlas, dry=dry_atlas)
