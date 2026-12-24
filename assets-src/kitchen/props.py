# Small things used on shelves, counters and in the laundry. Each stands on y = 0 at the current position.
from cab import *
PHD = os.path.join(ROOT, 'assets-src/cache/model'); CER = 'lib_ceramic_white'; G, MT = 'det_gloss', 'det_matte'; NC = dict(caps=(False, False))
def ph_mat(id, nor=False, rough=.5): t = os.path.join(PHD, id, 'textures', id); IMG['ph_' + id] = dict(img=f'{t}_diff_1k.jpg', rough=rough, **(dict(nor=f'{t}_nor_gl_1k.jpg') if nor else {}))
for i, n, r in (('food_apple_01', 0, .35), ('lemon', 0, .4), ('food_lime_01', 0, .4), ('food_pears_asian_01', 0, .5), ('croissant', 1, .5), ('wooden_bowl_01', 1, .5), ('wicker_basket_02', 1, .75), ('wicker_basket_01', 1, .75), ('potted_plant_04', 1, .6), ('wooden_cutting_board', 1, .6), ('wooden_spoon', 0, .6), ('pot_enamel_01', 1, .3)): ph_mat(i, bool(n), r)
IMG.update(fill=dict(img='fill.png', rough=.6), labels=dict(img='labels.png', rough=.7), books=dict(img='books.png', rough=.5))
_ph = {}
def ph(m, id, only=None, skip=None):
    """A reduced Poly Haven model (see ph.py), standing where the current position is. only: one of its parts, centred."""
    d = _ph.get(id) or _ph.setdefault(id, dict(np.load(os.path.join(RAW, f'ph_{id}.npz'))))
    for k in d:
        n, a = k.split('|')
        if a != 'P' or (only and not n.endswith(only)) or (skip and n.endswith(skip)): continue
        P = d[k].astype(float); q = P.reshape(-1, 3); c = (q.min(0) + q.max(0)) / 2 * A(1, 0, 1) if only else 0; N = d[n + '|N'] @ np.linalg.inv(m.M[:3, :3]); m.parts.setdefault((m.node, 'ph_' + id), []).append(((P - c) @ m.M[:3, :3].T + m.M[:3, 3], N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9), d[n + '|U'].astype(float), None))
def reuv(m, mat, f):
    """Rewrite the UVs of the last piece from its local positions."""
    P, N, U, c = m.parts[(m.node, mat)][-1]; m.parts[(m.node, mat)][-1] = (P, N, f((P - m.M[:3, 3]) @ np.linalg.inv(m.M[:3, :3]).T, U), c)
def plate(m, r=.13, mat=CER, col=None, n=36, rim=False):
    k = r / .13
    if rim: p = [(.088, .0055), (.125, .0190), (.1306, .0228), (.1300, .0240), (.128, .0235), (.110, .0165)]; m.lathe(mat, [(a * k, b) for a, b in p], n, flip=False, col=col, **NC); m._out(mat); return
    m.lathe(mat, [(a * k, b) for a, b in [(0, .002), (.072, .002), (.075, 0), (.079, 0), (.081, .003), (.088, .0055), (.125, .0190), (.1306, .0228), (.1300, .0240), (.128, .0235), (.090, .0105), (.080, .0085), (0, .0085)]], n, col=col, **NC)
def plates(m, n=6, r=.13, mat=CER, col=None, step=.0085):
    for i in range(n):
        with m.at(tr(0, i * step, 0)): plate(m, r, mat, col, rim=0 < i < n - 1)
def bowl(m, r=.075, h=.06, mat=CER, col=None, n=32, inner=None):
    out = [(0, .002), (r * .42, .002), (r * .44, 0), (r * .5, 0), (r * .52, .004), (r * .78, h * .32), (r * .94, h * .66), (r, h - .001), (r - .0012, h)]; inn = [(r - .0036, h - .001), (r * .90, h * .64), (r * .72, h * .30), (r * .42, .008), (0, .0065)]
    if inner: m.lathe(mat, out, n, flip=False, col=col, **NC); m._out(mat); m.lathe(mat, out[-1:] + inn, n, flip=False, col=inner, **NC); m._up(mat)
    else: m.lathe(mat, out + inn, n, col=col, **NC)
def mug(m, col='e8e2d6', r=.041, h=.092, mat=G, n=28, deg=0, coffee=False):
    with m.at(rot('y', deg)):
        m.lathe(mat, [(0, .0015), (r * .8, .0015), (r * .86, 0), (r * .95, .002), (r, .008), (r, h - .003), (r - .001, h - .0005), (r - .0025, h), (r - .004, h - .002), (r - .0042, .010), (r * .8, .006), (0, .0055)], n, col=col, **NC)
        m.tube(mat, fillet([(r - .002, h * .82, 0), (r + .026, h * .80, 0), (r + .028, h * .42, 0), (r - .002, h * .22, 0)], .016, 5), .0052, 10, caps=False, col=col, squash=(1.25, .8))
        if coffee: m.lathe(mat, [(r - .0041, h * .84), (0, h * .84)], n, flip=False, col='3a2114', **NC); m._up(mat)
def tumbler(m, r=.034, h=.10): m.lathe('glass_clear', [(0, 0), (r * .82, 0), (r * .86, .002), (r, h - .001), (r - .001, h), (r - .002, h - .001), (r * .82, .010), (0, .009)], 24, **NC)
def jar(m, r=.045, h=.16, fill=0, level=.8, lid='oak', n=28):
    """Glass jar with something dry in it. fill: 0 spaghetti, 1 beans, 2 coffee, 3 oats."""
    m.lathe('glass_clear', [(0, 0), (r - .004, 0), (r, .004), (r, h - .012), (r - .004, h - .003), (r - .004, h)], n, flip=False, **NC); m._out('glass_clear')
    a = level * h; m.lathe('fill', [(r - .0035, .004), (r - .0025, a - .002), (r - .006, a + .001), (0, a + .003)], n, flip=False, **NC); m._out('fill'); fold = lambda x: np.abs(x % 2 - 1)   # mirrored back and forth, so no seam shows
    reuv(m, 'fill', lambda p, U: np.stack([fill * .25 + .008 + fold(U[..., 0] / .09) * .234, .02 + .96 * fold(U[..., 1] / (.09 if fill else .4))], 2))
    if lid == 'oak': m.lathe('lib_oak_light', [(0, h - .008), (r - .0055, h - .008), (r - .0055, h), (r + .001, h + .0005), (r + .002, h + .003), (r + .002, h + .015), (r, h + .017), (0, h + .017)], n, uv='box', **NC)
    else: m.lathe(STEEL, [(0, h - .010), (r - .001, h - .010), (r - .001, h + .004), (r - .003, h + .006), (0, h + .006)], n, **NC)
def label(m, r, y0, y1, cell, arc=130, n=12, cells=(4, 2), mat='labels'):
    """Paper label round the front of a cylinder; cells count from the top left."""
    cx, cy = cell % cells[0], cells[1] - 1 - cell // cells[0]; th = [math.radians(-arc / 2 + arc * i / n) for i in range(n + 1)]; m.surf(mat, [[(r * math.sin(t), y, r * math.cos(t)) for t in th] for y in (y0, y1)], smooth=80); m.face(mat, (0, 0, 1)); g = .02
    reuv(m, mat, lambda q, U: np.stack([(cx + g + (np.arctan2(q[..., 0], q[..., 2]) / math.radians(arc) + .5) * (1 - 2 * g)) / cells[0], (cy + g + (q[..., 1] - y0) / (y1 - y0) * (1 - 2 * g)) / cells[1]], 2))
def pot(m, r=.05, h=.09, col='b7663f', mat=MT, n=28):
    m.lathe(mat, [(0, 0), (r * .72, 0), (r * .76, .003), (r * .96, h - .018), (r, h - .016), (r * 1.02, h - .002), (r, h), (r * .92, h - .001), (r * .88, h - .02)], n, flip=False, col=col, **NC); m._out(mat); m.lathe(MT, [(r * .92, h - .014), (r * .4, h - .010), (0, h - .012)], 14, flip=False, col='2c2119', **NC); m._up(MT)
def leaf(m, base, d, ln, w, col, droop=.35):
    """Heart-shaped leaf from base along d, folded a little on its rib."""
    d = A(*d) / np.linalg.norm(d); s_ = np.cross(d, A(0, 1, 0)); s_ /= np.linalg.norm(s_); n = np.cross(s_, d); g = []
    for t, ww in [(0, .10), (.14, .78), (.38, 1.), (.70, .62), (1., .03)]: c = A(*base) + d * ln * t - A(0, 1, 0) * droop * ln * t * t; g.append([c - s_ * ww * w / 2 + n * ww * w * .16, c, c + s_ * ww * w / 2 + n * ww * w * .16])
    m.sheet('det_leaf', g, 0, col=np.broadcast_to(A(*lin(col)), (16, 3, 3)) * (1 + .25 * (np.arange(16) % 2)[:, None, None] - .1))
def trailing(m, r=.055, h=.10, n=26, seed=1, col='c9c0b0', trail=.30, side=(0, 1)):
    """Pothos in a small pot, a few vines hanging over the front."""
    g = np.random.default_rng(seed); pot(m, r, h, col); greens = ['4f7336', '5f8440', '3f6230', '6f9148']
    for i in range(n):
        a = g.uniform(0, 2 * pi); e = g.uniform(.3, 1.1); q = g.uniform(.03, .10); b = A(math.sin(a) * r * .4, h, math.cos(a) * r * .4); t = b + A(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)) * q; m.tube('det_leaf', [b, (b + t) / 2 + A(0, .01, 0), t], .0012, 4, caps=False, col='6d8a4a'); leaf(m, t, (math.sin(a), .1, math.cos(a)), g.uniform(.045, .075), g.uniform(.035, .055), greens[g.integers(4)])
    for v in range(4 if trail else 0):
        a = math.atan2(*side) + g.uniform(-1.1, 1.1); o = A(math.sin(a), 0, math.cos(a)); L = trail * g.uniform(.5, 1.05); p = fillet([A(0, h, 0) + o * r * .5, A(0, h + .03, 0) + o * r * .95, A(0, h - .02, 0) + o * (r + .025), A(g.uniform(-.02, .02), h - L, 0) + o * (r + .02)], .03, 4); m.tube('det_leaf', p, .0014, 4, caps=False, col='6d8a4a'); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        for k in np.arange(.05, d[-1], .032): b = A(*[np.interp(k, d, p[:, e]) for e in range(3)]); s_ = a + (1 if int(k * 100) % 2 else -1) * g.uniform(.5, 1.2); leaf(m, b, (math.sin(s_), g.uniform(-.7, -.1), math.cos(s_)), g.uniform(.04, .065), g.uniform(.03, .045), greens[g.integers(4)], .5)
def book(m, i, w=.17, h=.235, t=.026):
    """Upright book, spine to the front: i picks the title."""
    m.box(MT, (-t / 2 + .0025, t / 2 - .0025), (.003, h - .003), (-w + .004, -.003), r=0, col='efe8d8')
    for sx in (-1, 1): m.box('books', sorted((sx * t / 2, sx * (t / 2 - .0025))), (0, h), (-w, -.002), r=.0006); reuv(m, 'books', lambda q, U: np.stack([i * .25 + .004 + np.clip((q[..., 2] + w) / w if sx < 0 else -q[..., 2] / w, 0, 1) * .242, .504 + .492 * q[..., 1] / h], 2))
    arc = [(t / 2 * math.sin(math.radians(b)), -.002 + .006 * math.cos(math.radians(b))) for b in range(-90, 91, 30)]; sp = lambda q, U: np.stack([(i + .04 + .92 * (q[..., 0] / t + .5)) * .0625, .004 + .492 * q[..., 1] / h], 2)
    m.surf('books', [[(x, y, z) for x, z in arc] for y in (0, h)], smooth=80); m.face('books', (0, 0, 1)); reuv(m, 'books', sp)
    for y in (0, h): m.add('books', [(x, y, z) for x, z in arc], [(0, k, k + 1) for k in range(1, 6)]); m.face('books', (0, 1 if y else -1, 0)); reuv(m, 'books', sp)
def folded(m, w=.30, d=.24, t=.045, col=None, mat='lib_towel', seed=0):
    """One folded towel, its rounded fold to the front."""
    th = t / 4.3
    for k, (r, n) in enumerate(((t / 2 - th / 2, 7), (t / 2 - th * 1.55, 3))):
        yc = t / 2; zf = d / 2 - t / 2 - k * th * .2; pth = [(-d / 2, yc - r), (0, yc - r)] + [(zf + r * math.cos(a), yc + r * math.sin(a)) for a in np.linspace(-pi / 2, pi / 2, 8)] + [(0, yc + r), (-d / 2, yc + r * .96)]; g = np.zeros((len(pth), n, 3))
        for i, (z, y) in enumerate(pth):
            for j in range(n): v = j / (n - 1) - .5; g[i, j] = (v * (w - k * .006), y + ((.0016 * math.sin(v * 9 + seed + i * .7) - .0035 * abs(2 * v) ** 4) if y > yc else 0), z + .0022 * math.sin(v * 7 + seed * 2.1 + i * .3))
        m.sheet(mat, g, th * .92, col=col)
def towels(m, cols=(None, None, None), w=.30, d=.24, t=.042, seed=0, mat='lib_towel'):
    for i, c in enumerate(cols):
        with m.at(tr(.004 * math.sin(i * 2.3 + seed), i * t * .97, .003 * math.cos(i * 1.7 + seed)), rot('y', 1.6 * math.sin(i * 1.9 + seed))): folded(m, w, d, t, c, mat if c is None else MT, seed + i)
