# Pantry: tall units that line up with the kitchen's, and open shelves full of food. Labels: pantry_tex.py. Sizes and use: docs/STORAGE-MODELS.md.
from cab import *; import props as pr
from props import G, MT, NC
MODELS = {}; IMG['pantry'] = dict(img='pantry.png', rough=.55); PN = 'pantry'; WIC, LIN, JUTE, SHD = 'lib_wicker', 'lib_linen', 'lib_jute', .350
def both(name, f): MODELS[name] = lambda: f(name, False); MODELS[name + '_wood'] = lambda: f(name + '_wood', True)
def meta(m, *tags, anchor='floor', **k): m.meta = dict(category='kitchen', anchor=anchor, tags=['pantry', *tags], **k); return m
KT = dict(a='#6d7a6a', c='#3a3835')
# ---- closed: the same carcass, fronts and heights as k_tall_pantry_60
def tall(n, wd, w, *tags): m = meta(Kit(n, wd), 'kitchen', 'tall', *tags, tints=KT); m.body(-w / 2, w / 2, KICK, TALL, lid=True); return m
def p30(n, wd):
    m = tall(n, wd, .30, 'pull-out'); m.front(-.15, .15, F0, TALL)
    if wd: m.box(H, (-.0055, .0055), (.90, 1.30), (FRONT + .0145, FRONT + .0163), r=.0005); [m.rod(H, (0, y, FRONT - .001), (0, y, FRONT + .016), .0045, 8) for y in (.94, 1.26)]
    else: m.pull(0, 1.10, .36, True)
    return m
def p45(n, wd): m = tall(n, wd, .45); m.door(-.225, .225, F0, 1.40, 'r', 'mid'); m.door(-.225, .225, 1.40, TALL, 'r', 'bottom'); return m
def p90(n, wd):
    m = tall(n, wd, .90, 'double doors')
    for y0, y1, at in ((F0, 1.40, 'mid'), (1.40, TALL, 'bottom')): m.door(-.45, 0, y0, y1, 'r', at); m.door(0, .45, y0, y1, 'l', at)
    return m
both('pantry_30', p30); both('pantry_45', p45); both('pantry_90', p90)

TINC = '#a9adae'
# ---- food. Everything stands on y = 0 of the current position, front +Z
def cellrect(i, w=1, h=1): return (i % 8 / 8, 1 - (i // 8 + h) / 8, (i % 8 + w) / 8, 1 - i // 8 / 8)
def wrapped(m, r, y0, y1, rect, arc=130, n=10, turn=0, ry=None):
    """A piece of the sheet round a cylinder (or a cone: ry gives the radius at a height)."""
    th = [math.radians(turn - arc / 2 + arc * i / n) for i in range(n + 1)]; f = ry or (lambda y: r); m.surf(PN, [[(f(y) * math.sin(t), y, f(y) * math.cos(t)) for t in th] for y in (y0, y1)], smooth=80); P, N, U, c = m.parts[(m.node, PN)][-1]; g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); d = P.mean(1) - m.M[:3, 3]; d -= m.M[:3, 1] * (d @ m.M[:3, 1])[:, None]
    if (g * d).sum() < 0: m.parts[(m.node, PN)][-1] = (P[:, ::-1], -N[:, ::-1], U[:, ::-1], c)
    u0, v0, u1, v1 = rect; e = .003; t0 = math.radians(turn); pr.reuv(m, PN, lambda q, U: np.stack([u0 + e + (u1 - u0 - 2 * e) * np.clip((((np.arctan2(q[..., 0], q[..., 2]) - t0 + pi) % (2 * pi) - pi) / math.radians(arc) + .5), 0, 1), v0 + e + (v1 - v0 - 2 * e) * (q[..., 1] - y0) / (y1 - y0)], 2))
def jar(m, r=.050, h=.20, fill=0, level=.8, label=None, lid='oak', n=14):
    m.lathe('glass_clear', [(0, 0), (r - .004, 0), (r, .004), (r, h - .014), (r - .005, h)], n, flip=False, **NC); m._out('glass_clear'); a = level * h; m.lathe(PN, [(r - .003, .004), (r - .003, a - .002), (0, a + .003)], n, flip=False, **NC); m._out(PN)
    u0, v0, u1, v1 = cellrect(fill); fold = lambda x: np.abs(x % 2 - 1)
    def seen(q, U):   # a cell of the sheet is 17 cm: grains at their real size; the top is mapped from above
        top = (q[..., 1].min(1) > a - .003)[:, None]; th = np.arctan2(q[..., 0], q[..., 2]); th = np.where(th - th.min(1, keepdims=True) > pi, th - 2 * pi, th)
        return np.stack([u0 + .003 + .119 * np.where(top, np.clip(q[..., 0] / .17 + .5, 0, 1), fold(th * r / .17)), v0 + .003 + .119 * np.where(top, np.clip(q[..., 2] / .17 + .5, 0, 1), np.clip(q[..., 1] / .17, 0, 1))], 2)
    pr.reuv(m, PN, seen)
    if lid == 'oak': m.lathe(OAK, [(r - .006, h - .003), (r + .002, h), (r + .002, h + .015), (r, h + .017), (0, h + .017)], n, uv='box', **NC)
    else: m.lathe(G, [(r - .001, h - .013), (r + .0005, h - .012), (r + .0005, h + .002), (r - .003, h + .004), (0, h + .004)], n, col=TINC if lid == 'steel' else lid, **NC)
    if label is not None: k = min(.075, h * .42); wrapped(m, r + .0006, h * .28, h * .28 + k, cellrect(16 + label), arc=math.degrees(k / r))
def tin(m, i, r=.0375, h=.110, turn=0, n=14, lid=True):
    m.lathe(G, [*([(0, h - .003), (r - .004, h - .003)] if lid else []), (r - .002, h), (r + .0008, h), (r + .0008, h - .0035)], n, flip=False, col=TINC, **NC); m._up(G); u = cellrect(32 + (i % 4) * 2 + (i // 4) * 8, 2)
    for k in (0, 180): wrapped(m, r, 0, h - .003, u, 180, n // 2, turn + k)
def packet(m, i, w=.12, h=.20, d=.055):
    m.box(PN, (-w / 2, w / 2), (0, h), (-d / 2, d / 2), r=.0012); u0, v0, u1, v1 = cellrect(48 + i, 1, 2)
    P, N, U, c = m.parts[(m.node, PN)][-1]; L = np.linalg.inv(m.M[:3, :3]).T; f = (np.abs(N.mean(1) @ L)).argmax(1); pr.reuv(m, PN, lambda q, U: np.where((f == 2)[:, None, None], np.stack([u0 + .003 + (q[..., 0] / w + .5) * (.119), v0 + .003 + q[..., 1] / h * .244], 2), np.stack([u0 + .003 + .010 * (q[..., 2] / d + .5), v0 + .02 + .01 * q[..., 1] / h], 2)))
def jam(m, kind, r=.034, h=.082, n=14):
    col, lab, lid = [('#4a0f1c', 8, '#b8923e'), ('#c4801c', 9, '#2f3a36'), ('#d98a3a', 10, '#b8923e'), ('#7f8f3c', 11, '#8f3a30')][kind]
    m.lathe(G, [(r - .003, 0), (r, .004), (r, h - .020), (r - .005, h - .009)], n, flip=False, col=col, **NC); m._out(G); m.lathe(G, [(r - .006, h - .010), (r - .001, h - .010), (r - .001, h + .004), (r - .003, h + .006), (0, h + .006)], n, flip=False, col=lid, **NC); wrapped(m, r + .0005, .014, h - .024, cellrect(16 + lab), arc=80)
def bottle(m, kind):
    col, lab, cap, r, h, nk = [('#2c3416', 12, '#1b1b1a', .034, .275, .010), ('#8a4a18', 13, '#d8d2c2', .036, .240, .012), ('#4a2210', 14, '#8f3a30', .033, .200, .012), ('#dfd9a6', 15, '#e6e0d0', .038, .290, .013), ('#10180f', None, '#6d1f1f', .037, .300, .014)][kind]
    m.lathe(G, [(0, 0), (r - .003, 0), (r, .004), (r, h * .60), (r * .90, h * .67), (nk + .004, h * .78), (nk, h * .84), (nk, h * .92)], 13, col=col, **NC); m.lathe(MT, [(nk, h * .90), (nk + .0016, h * .90), (nk + .0016, h), (0, h)], 8, col=cap, **NC)
    if lab is not None: wrapped(m, r + .0006, h * .16, h * .16 + r * 1.9, cellrect(16 + lab), arc=109)
def lump(m, rx, ry, rz, col, col2=None, seed=0, n=8, k=6, bump=.06, stem=None):
    """One potato, onion, apple ...: an ellipsoid with dents, darker below, on y = 0."""
    g = np.random.default_rng(seed); a, b, c = g.uniform(0, 6, 3); V, C = [], []; c0, c1 = A(*lin(col)), A(*lin(col2 or col))
    for i in range(k + 1):
        t = pi * i / k
        for j in range(n): p = 2 * pi * j / n; q = 1 + bump * (math.sin(2 * p + a + 2 * t) * math.sin(t) + .6 * math.sin(3 * t + b) * math.cos(p + c)); V.append((rx * math.sin(t) * math.cos(p) * q, ry * (1 - math.cos(t)) * (1 if i else 1), rz * math.sin(t) * math.sin(p) * q)); u = .5 + .5 * math.sin(p * 2 + c + t * 3); C.append((c0 * (1 - u) + c1 * u) * (.72 + .30 * i / k))
    T = [t for i in range(k) for j in range(n) for t in ((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n), (i * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))]; V = np.array(V); T = np.array(T); P = V[T] - A(0, ry, 0); nn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ok = np.linalg.norm(nn, axis=1) > 1e-12; T = T[ok]
    if (nn[ok] * P[ok].mean(1)).sum() < 0: T = T[:, ::-1]
    m.add(MT, V, T, smooth=80, col=np.array(C)[T])
    if stem: m.tube(MT, [(0, 2 * ry - .004, 0), (.002, 2 * ry + stem, .001)], .0022, 5, col='#5a4a2c')
VEG = dict(potato=((.040, .028, .031), '#b8925c', '#a07c48', .10, None), onion=((.036, .033, .036), '#b4742c', '#cf9444', .03, .014), redonion=((.034, .031, .034), '#6a2238', '#84344c', .03, .012), apple=((.037, .034, .037), '#a62c20', '#c8a040', .04, .012), pear=((.032, .040, .032), '#a8a848', '#b8a03c', .05, .014), lemon=((.034, .026, .027), '#e0b828', '#e8c43c', .03, None), beet=((.034, .034, .034), '#4a1626', '#5c2234', .05, .02))
def heap(m, w, d, h, kinds, seed=1, step=.070):
    """Vegetables filling a box w x d up to about h: a full top layer, a sunk one below."""
    g = np.random.default_rng(seed); nx, nz = max(1, int(w / step)), max(1, int(d / step))
    for layer, y in ((0, h - .062), (1, h - .022)):
        for i in range(nx - layer):
            for j in range(nz - (layer if nz > 1 else 0)):
                k = kinds[g.integers(len(kinds))]; (a, b, c), c0, c1, bp, st = VEG[k]; x = (i - (nx - layer - 1) / 2) * w / nx + g.uniform(-.006, .006); z = (j - (nz - (layer if nz > 1 else 0) - 1) / 2) * d / nz + g.uniform(-.006, .006)
                with m.at(tr(x, y + g.uniform(-.006, .006) - b, z), rot('y', g.uniform(0, 360)), tr(0, b, 0), rot('x', g.uniform(-38, 38)), tr(0, -b, 0)): lump(m, a, b, c, c0, c1, int(g.integers(99)), bump=bp, stem=st if layer else None, **({} if layer else dict(n=6, k=3)))
def crate(m, w, d, h, kinds, seed=1):
    t = .009
    for sx in (-1, 1):
        for sz in (-1, 1): m.box(OAK, sorted((sx * (w / 2 - t), sx * (w / 2 - t - .022))), (0, h), sorted((sz * (d / 2 - t), sz * (d / 2 - t - .022))), r=0, grain='y')
    n = 3 if h > .16 else 2; sl = (h - .010 * (n - 1)) / n
    for k in range(n):
        y = k * (sl + .010)
        for s in (-1, 1): m.box(OAK, (-w / 2, w / 2), (y, y + sl), sorted((s * d / 2, s * (d / 2 - t))), r=.0012 * (s > 0), off=(.2 * k, .1 * s)); m.box(OAK, sorted((s * w / 2, s * (w / 2 - t))), (y, y + sl), (-d / 2 + t, d / 2 - t), r=0, grain='z', off=(.2 * k, .3 * s))
    m.box(OAK, (-w / 2 + t, w / 2 - t), (.004, .012), (-d / 2 + t, d / 2 - t), r=0); m.box(MT, (-w / 2 + t, w / 2 - t), (.012, h - .085), (-d / 2 + t, d / 2 - t), r=0, col='#2a1e14'); heap(m, w - 2 * t - .01, d - 2 * t - .01, h - .008, kinds, seed)
def basket(m, w, d, h, content=None, seed=2, cloth=False):
    """Woven basket, a little bellied, with a thick rim and two handles; content: vegetables, or a folded cloth."""
    sq = lambda t, a, b: (a * math.copysign(abs(math.cos(t)) ** .42, math.cos(t)), b * math.copysign(abs(math.sin(t)) ** .42, math.sin(t))); K = 22
    def ring(k, y): return [(p[0] * k, y, p[1] * k) for p in (sq(2 * pi * j / K, w / 2, d / 2) for j in range(K))]
    m.loft(WIC, [ring(.86, 0), ring(.93, h * .3), ring(.97, h * .7), ring(.985, h - .006)], (True, False), 60, uv='ring'); m.loft(WIC, [ring(.985 - .03, h - .006), ring(.90, h * .3), ring(.82, .010)], (False, True), 60, flip=None)
    m.tube(WIC, ring(.972, h), .0085, 6, closed=True)
    for s in (-1, 1): m.tube(WIC, fillet([(s * w * .475, h - .01, -.045), (s * w * .52, h + .030, -.035), (s * w * .52, h + .030, .035), (s * w * .475, h - .01, .045)], .02, 2), .0065, 5)
    if content: m.box(MT, (-w * .40, w * .40), (h * .4, h - .080), (-d * .40, d * .40), r=0, col='#2a1e14'); heap(m, w * .80, d * .80, h - .002, content, seed)
    if cloth:
        for i, c in enumerate((None, '#8fa09a')):
            with m.at(tr(0, h - .055 + i * .034, 0)): pr.folded(m, w * .80, d * .78, .032, c, LIN if c is None else MT, seed + i)
def sack(m, w=.24, d=.20, h=.30, col=None, fill=None, seed=1, label=None):
    """Sack of coarse cloth with a rolled-down top, slumped and creased; fill: a cell of the sheet (flour, beans ...) or vegetables; label: a paper one sewn on."""
    g = np.random.default_rng(seed); ph1, ph2, ph3 = g.uniform(0, 6, 3); K = 36; mat = JUTE if col is None else MT; T = np.arange(K) / K * 2 * pi
    def ring(y, k=1., f=1.):   # creases run down from the roll and die out towards the full belly; the corners hang
        u = y / h; c = f * (.012 + .040 * np.clip((u - .35) / .5, 0, 1) ** 1.5)
        return [((w / 2) * k * math.copysign(abs(math.cos(t)) ** .66, math.cos(t)) * (1 + c * (math.sin(7 * t + ph1 + 1.5 * u) + .6 * math.sin(12 * t + ph2 - 3 * u)) + .022 * math.sin(2 * t + 9 * u + ph3)), y + .006 * f * math.sin(3 * t + ph3) * u, (d / 2) * k * math.copysign(abs(math.sin(t)) ** .66, math.sin(t)) * (1 + c * (math.sin(6 * t + ph2 + 2 * u) + .6 * math.sin(11 * t + ph1)) + .022 * math.sin(2 * t - 7 * u + ph1))) for t in T]
    q = h * .80; m.loft(mat, [ring(0, .86, 0), ring(.018, .97, .5), ring(h * .22, 1.05, .8), ring(h * .42, 1.06), ring(h * .60, 1.02), ring(h * .74, .98), ring(q, .95)], (True, False), 70, col=col)
    m.loft(mat, [ring(q - .012, .98), ring(q - .002, 1.05), ring(q + .022, 1.075), ring(q + .044, 1.05), ring(q + .054, 1.0), ring(q + .046, .94), ring(q + .004, .90)], (False, False), 70, col=col, flip=False); m._out(mat)
    if label is not None: tag(m, (d / 2) * 1.115, h * .26, .105, label)
    if isinstance(fill, int):
        u0, v0, _, _ = cellrect(fill); m.lathe(PN, [(1, 0), (.7, .10), (.35, .17), (0, .20)], 20, flip=False, **NC); m._up(PN); P, N, U, c = m.parts[(m.node, PN)].pop(); L = m.M[:3, :3]; loc = (P - m.M[:3, 3]) @ np.linalg.inv(L).T; fold = lambda x: np.abs(x % 2 - 1); U = np.stack([u0 + .004 + .117 * fold(loc[..., 0] * w / .19 + 3), v0 + .004 + .117 * fold(loc[..., 2] * d / .19 + 3)], 2); loc = loc * A(w * .455, .19, d * .455) + A(0, q + .024, 0); m.parts[(m.node, PN)].append((loc @ L.T + m.M[:3, 3], N, U, c))
    elif fill:
        with m.at(tr(0, 0, 0)): heap(m, w * .74, d * .74, q + .050, fill, seed)
def tag(m, z, y0, k, i):
    """Paper label, a little curved, in front of a sack."""
    x = [(-.5 + j / 6) * k for j in range(7)]; m.surf(PN, [[(a, y, z - .10 * a * a / k) for a in x] for y in (y0, y0 + k)], smooth=80); P, N, U, c = m.parts[(m.node, PN)][-1]; g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]) @ m.M[:3, 2]
    if g.sum() < 0: m.parts[(m.node, PN)][-1] = (P[:, ::-1], -N[:, ::-1], U[:, ::-1], c)
    u0, v0, _, _ = cellrect(16 + i); pr.reuv(m, PN, lambda q, U: np.stack([u0 + .003 + .119 * (q[..., 0] / k + .5), v0 + .003 + .119 * (q[..., 1] - y0) / k], 2))
def pot_big(m, r=.12, h=.16, col='#a63a2c'):
    m.lathe(G, [(r * .90, 0), (r * .97, .006), (r, .020), (r, h - .004), (r + .004, h), (r + .004, h + .003)], 26, flip=False, col=col, **NC); m._out(G); m.lathe(G, [(r + .004, h + .003), (r + .002, h + .008), (r * .9, h + .018), (r * .5, h + .030), (0, h + .034)], 26, flip=False, col=col, **NC); m._up(G); m.lathe_at(G, (0, h + .033, 0), [(0, 0), (.008, 0), (.007, .010), (.018, .016), (.018, .021), (0, .024)], 12, col=TINC)
    for s in (-1, 1): m.tube(G, fillet([(s * r, h - .030, -.040), (s * (r + .028), h - .026, -.034), (s * (r + .028), h - .026, .034), (s * r, h - .030, .040)], .016, 3), .0065, 6, col=col)
def bowls(m):
    for i, (r, h, c) in enumerate(((.115, .085, '#e2d8c4'), (.098, .078, '#8a9a8c'), (.080, .068, '#e2d8c4'))):
        with m.at(tr(0, .018 * i, 0)): m.lathe(G, [(r * .42, 0), (r * .72, h * .22), (r * .94, h * .66), (r, h), (r - .004, h), *([(r * .90, h * .66), (r * .66, h * .24), (0, h * .14)] if i == 2 else [(r * .92, h * .80)])], 24, flip=None, col=c, **NC)
def egg_tray(m):
    m.plate(MT, rrect(.30, .15, .012, 3), 0, .030, r=.004, col='#8f8a7e')
    for i in range(6):
        for j in range(3):
            with m.at(tr(-.122 + .049 * i, .012, -.048 + .048 * j)): lump(m, .0215, .027, .0215, ('#e2bd94', '#d9a97c', '#ecd8bc')[(i * 2 + j) % 3], seed=i, n=7, k=5 if j == 2 else 4, bump=0)

# ---- open shelves. A row is a list of (thing, width, arguments ...); widths are shared out over the board
def _tins(m, w, i, high=2, deep=2):  # only the top ones have a lid to see, the back ones fewer sides, and behind the lower ones there is nothing
    for k in range(high):
        for z in range(deep if k == high - 1 else 1):
            with m.at(tr(.002 * (k % 2), .110 * k, .040 - .080 * z)): tin(m, i, turn=(-12, 14, 5, -20)[(k + z + i) % 4], n=10 if z else 14, lid=k == high - 1)
def _jars(m, w, r, h, fill, level, label): jar(m, r, h, fill, level, label)
def _jams(m, w, a, b=None):
    for q, z in ((a, .045), (b if b is not None else a, -.040)):
        with m.at(tr(0, 0, z)): jam(m, q, n=14 if z > 0 else 9)
    with m.at(tr(.003, .089, .043)): jam(m, a)
def _packs(m, w, *ks):
    n = len(ks)
    for i, (k, pw, ph_, pd) in enumerate(ks):
        with m.at(tr((i - (n - 1) / 2) * w / n, 0, .02 - .012 * (i % 2)), rot('y', (3, -5, 2)[i % 3])): packet(m, k, pw, ph_, pd)
def _bottles(m, w, *ks):
    n = len(ks)
    for i, k in enumerate(ks):
        with m.at(tr((i - (n - 1) / 2) * w / n, 0, .035 * (-1) ** i)): bottle(m, k)
THING = dict(tins=_tins, jar=_jars, jams=_jams, packs=_packs, bottles=_bottles, crate=lambda m, w, d, h, k, s=1: crate(m, w - .02, d, h, k, s), basket=lambda m, w, d, h, *a, **k: basket(m, w - .03, d, h, *a, **k), cloths=lambda m, w, d, h, s=1: basket(m, w - .03, d, h, None, s, True), sack=lambda m, w, d, h, f, s=1, l=None: sack(m, w - .03, d, h, None, f, s, l), pot=lambda m, w, *a: pot_big(m, *a), bowls=lambda m, w: bowls(m), eggs=lambda m, w: egg_tray(m))
def shelf_row(m, x0, x1, y, zc, row):
    tot = sum(r[1] for r in row); gap = (x1 - x0 - tot) / len(row); x = x0
    for t, w, *a in row:
        with m.at(tr(x + gap / 2 + w / 2, y, zc)): THING[t](m, w, *a)
        x += w + gap
YS, T0 = (.075, .455, .790, 1.110, 1.410, 1.690), .020   # tops of the shelves
def frame(m, w, D=SHD, light=None):
    """Painted back of boards, uprights and plinth, oak shelves with a small lip."""
    x = w / 2; m.box(P, (-x + .001, x - .001), (.05, TALL - .001), (0, .010), r=0, grain='y'); n = max(4, round(w / .1))
    for i in range(1, n): q = -x + w * i / n; m.box(MT, (q - .0011, q + .0011), (.08, TALL - .03), (.0098, .0106), r=0, skip='-z', col='#8f897c')
    for s in (-1, 1): m.box(P, sorted((s * x, s * (x - .022))), (0, TALL), (.008, D), r=.0015, grain='y')
    x -= .022; m.box(P, (-x, x), (TALL - .022, TALL), (.010, D - .001), r=.0012); m.box(P, (-x, x), (0, .055), (D - .040, D - .025), r=.001); m.box(P, (-x, x), (TALL - .070, TALL - .022), (D - .020, D - .002), r=.0012)
    for i, y in enumerate(YS): m.box(OAK, (-x, x), (y - T0, y), (.010, D - .006), r=.0015, off=(.31 * i, .17 * i))
    if light: m.box('emit_strip', (-x + .01, x - .01), (TALL - .031, TALL - .023), (D - .036, D - .024), r=0, skip='+y'); m.light((0, TALL - .05, D + .02), lm=light, k=2900, type='spot', dir=[0, -1, -.10], cone=100)
    return x
OT = dict(a='#e7e2d6'); J = lambda f, l, r=.050, h=.20, lv=.8: ('jar', 2 * r + .004, r, h, f, lv, l)
R_VEG = ('crate', .28, .29, .20, ['potato'], 3); R_ON = ('crate', .28, .29, .20, ['onion', 'onion', 'redonion'], 5); R_AP = ('basket', .28, .27, .17, ['apple', 'apple', 'pear'], 4); LAYOUT = {
 .60: [[('sack', .25, .22, .32, 12, 1, 0), ('crate', .28, .28, .22, ['potato'], 3)], [('basket', .27, .27, .17, ['onion', 'redonion'], 4), ('cloths', .25, .26, .18)], [J(0, 1, .052, .21), J(1, 3, .052, .17, .7), J(4, 7, .048, .15), J(3, 6, .050, .26, .9)], [('tins', .085, 0), ('tins', .085, 1), ('tins', .085, 2), ('packs', .22, (0, .11, .19, .06), (3, .10, .17, .05))], [('jams', .075, 0), ('jams', .075, 1, 2), ('jams', .075, 3), ('bottles', .27, 0, 1, 2)], [('pot', .29, .105, .15, '#d8a23c'), ('bowls', .23)]],
 .90: [[('sack', .26, .23, .33, 12, 1, 0), R_VEG, R_ON], [R_AP, ('basket', .28, .27, .17, ['lemon', 'lemon', 'beet'], 7), ('cloths', .26, .26, .18, 3)], [J(0, 1, .056, .22), J(1, 3, .052, .17, .7), J(5, 2, .056, .22, .75), J(2, 4, .052, .17), J(3, 6, .050, .27, .9), J(4, 7, .048, .15, .85), J(11, 5, .050, .18)], [('tins', .085, 0), ('tins', .085, 0), ('tins', .085, 1), ('tins', .085, 2, 1), ('tins', .085, 3), ('packs', .33, (0, .11, .20, .06), (2, .10, .22, .05), (3, .10, .17, .05))], [('jams', .075, 0), ('jams', .075, 0, 1), ('jams', .075, 1), ('jams', .075, 2), ('jams', .075, 3), ('bottles', .40, 0, 1, 3, 4, 2)], [('pot', .30, .115, .16), ('bowls', .24), ('packs', .28, (6, .15, .26, .06), (5, .11, .20, .05))]],
 1.20: [[('sack', .27, .23, .33, 12, 1, 0), R_VEG, R_ON, ('sack', .26, .22, .30, 0, 6, 1)], [R_AP, ('eggs', .31), ('basket', .28, .27, .17, ['lemon', 'lemon', 'beet'], 7), ('cloths', .24, .26, .18, 3)], [J(0, 1, .056, .22), J(1, 3, .052, .17, .7), J(5, 2, .056, .22, .75), J(2, 4, .052, .17), J(3, 6, .050, .27, .9), J(12, 0, .056, .22, .7), J(9, None, .050, .18, .8), J(11, 5, .050, .18), J(4, 7, .048, .15, .85)], [('tins', .085, 0), ('tins', .085, 1), ('tins', .085, 2, 1), ('tins', .085, 3), ('tins', .085, 4), ('tins', .085, 5, 1), ('packs', .44, (0, .11, .20, .06), (2, .10, .22, .05), (3, .10, .17, .05), (1, .11, .12, .07))], [('jams', .075, 0), ('jams', .075, 0, 1), ('jams', .075, 1), ('jams', .075, 2), ('jams', .075, 3), ('bottles', .30, 0, 0, 1, 2), ('bottles', .32, 4, 3, 4, 4)], [('pot', .30, .115, .16), ('bowls', .24), ('packs', .38, (6, .15, .26, .06), (6, .15, .26, .06), (5, .11, .20, .05))]]}
def popen(w):
    def f():
        n = f'pantry_open_{round(w * 100)}'; m = meta(Kit(n), 'open', 'shelves', 'food', 'walk-in', tints=OT); x = frame(m, w, light=None if w < .8 else round(230 * w))
        for y, r in zip(YS, LAYOUT[w]): shelf_row(m, -x + .008, x - .008, y, .178, r)
        return m
    return f
for w_ in (.60, .90, 1.20): MODELS[f'pantry_open_{round(w_ * 100)}'] = popen(w_)
def corner():
    m = meta(Kit('pantry_corner_90'), 'open', 'shelves', 'food', 'walk-in', 'corner', tints=OT, footprint='L in 0.90 x 0.90 with the room corner at (-0.45, 0), legs 0.35 deep. Runs continue at x = +0.45 facing +Z, and at z = 0.90 turned +90 degrees, facing +X. For a right-hand corner turn the model by -90 degrees.')
    X, Z = .45, .90; D = SHD; L = lambda i, d: [(-X + i, i), (X - .022, i), (X - .022, d), (-X + d, d), (-X + d, Z - .022), (-X + i, Z - .022)]
    m.box(P, (-X, X), (.05, TALL - .001), (0, .010), r=0, grain='y'); m.box(P, (-X, -X + .010), (.05, TALL - .001), (.010, Z), r=0, grain='y'); m.box(P, (X - .022, X), (0, TALL), (.008, D), r=.0015, grain='y'); m.box(P, (-X + .008, -X + D), (0, TALL), (Z - .022, Z), r=.0015, grain='y')
    m.plate(P, L(.010, D - .001), TALL - .022, TALL, r=.0012); m.box(P, (-X + D - .040, X - .022), (0, .055), (D - .040, D - .025), r=.001); m.box(P, (-X + D - .040, -X + D - .025), (0, .055), (D - .025, Z - .022), r=.001, grain='z')
    for i in range(1, 9): q = -X + .1 * i; m.box(MT, (q - .0011, q + .0011), (.08, TALL - .03), (.0098, .0106), r=0, skip='-z', col='#8f897c'); m.box(MT, (-X + .0098, -X + .0106), (.08, TALL - .03), (.1 * i - .0011, .1 * i + .0011), r=0, skip='-x', col='#8f897c')
    for i, y in enumerate(YS): m.plate(OAK, L(.010, D - .006), y - T0, y, r=.0015, off=(.31 * i, .17 * i))
    m.light((-X + D + .06, TALL - .05, D + .06), lm=230, k=2900, type='spot', dir=[0, -1, 0], cone=110); m.box('emit_strip', (-X + D - .036, X - .03), (TALL - .031, TALL - .023), (D - .036, D - .024), r=0, skip='+y')
    a, b = -X + D + .01, X - .030; Q = [([('crate', .28, .29, .20, ['potato'], 3), ], [('crate', .30, .29, .20, ['onion', 'redonion'], 5)], ('sack', .28, .25, .33, 12, 1, 0)), ([R_AP], [('basket', .28, .27, .17, ['lemon', 'beet'], 7)], ('pot', .28, .11, .15)), ([J(0, 1, .054, .22), J(1, 3, .050, .17, .7), J(5, 2, .054, .20, .75), J(4, 7, .048, .15)], [J(2, 4, .052, .17), J(3, 6, .050, .26, .9), J(11, 5, .052, .20), J(12, 0, .056, .22, .7)], ('basket', .27, .24, .17, ['onion'], 9)),
      ([('tins', .085, 0), ('tins', .085, 1), ('tins', .085, 2, 1), ('tins', .085, 3)], [('packs', .36, (0, .11, .20, .06), (2, .10, .22, .05), (3, .10, .17, .05))], ('cloths', .27, .25, .18)), ([('jams', .075, 0), ('jams', .075, 1), ('jams', .075, 2), ('jams', .075, 3)], [('bottles', .40, 0, 1, 3, 4, 2)], ('bowls', .24)), ([('packs', .28, (6, .15, .26, .06), (5, .11, .20, .05))], [('bowls', .24)], ('pot', .28, .115, .16, '#2f4a45'))]
    for y, (r, s, c) in zip(YS, Q):
        shelf_row(m, a, b, y, .178, r)
        with m.at(tr(-X, 0, 0), rot('y', 90)): shelf_row(m, -(Z - .030), -(D + .005), y, .178, s)
        with m.at(tr(-X + .175, y, .175), rot('y', 40 if c[0] != 'sack' else 0)): THING[c[0]](m, c[1], *c[2:])
    return m
MODELS['pantry_corner_90'] = corner
def door_rack():
    """Narrow shelves with a rail, for the back of a door or the strip of wall beside it."""
    m = meta(Kit('pantry_door_rack'), 'rack', 'door', 'spices', anchor='wall', mount=.35, place_y=.35, tints=dict(a='#e7e2d6')); x, D, H1 = .25, .115, 1.50
    for s in (-1, 1): m.box(P, sorted((s * x, s * (x - .016))), (0, H1), (0, D), r=.0015, grain='y')
    x -= .016; ys = (.0, .36, .66, .93, 1.20); m.box(P, (-x, x), (0, H1), (0, .006), r=0, grain='y')
    for i, y in enumerate(ys):
        m.box(OAK, (-x, x), (y, y + .014), (.006, D - .004), r=.0012, off=(.3 * i, .1)); [m.rod(STEEL, (-x, y + q, D - .008), (x, y + q, D - .008), .003, 8, round_=False) for q in ((.075, ) if y > .5 else (.075, .13))]
    def at(x_, i, z=.052): return m.at(tr(x_, ys[i] + .0142, z))
    for k, q in enumerate((0, 3, 1, 4, 2)):
        with at(-.18 + .09 * k, 0): bottle(m, q)
    for k, (i, w) in enumerate(((2, .10), (0, .11), (4, .09), (7, .08))):
        with at(-.165 + .108 * k, 1, .046): packet(m, i, w, .20 - .02 * (k % 3), .045)
    for k, i in enumerate((0, 1, 2, 5, 4)):
        with at(-.176 + .088 * k, 2, .050): tin(m, i, turn=8 * (k % 3) - 6)
    for k in range(5):
        with at(-.170 + .085 * k, 3, .050): jam(m, (0, 1, 3, 2, 0)[k])
    for k, (f, l) in enumerate(((14, None), (13, None), (9, None), (8, None), (1, None), (11, None), (4, None))):
        with at(-.198 + .066 * k, 4, .046): jar(m, .024, .080, f, .8, None, 'steel', n=14)
    return m
MODELS['pantry_door_rack'] = door_rack
