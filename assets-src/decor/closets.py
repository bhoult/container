"""Closets for two people: built-in ones with doors, open walk-in fittings, a corner, shoes, a dressing table. Sizes and use: docs/STORAGE-MODELS.md. Cloth: clothes_tex.py."""
from props import *; from tables import OAK, WAL, BLK, leg, knob
from soft import N, folded, pair, shoe; from storage import hat, box_storage
A_, C_, OAKX = 'lib_paint_satin@a', mat('metal_satin@c', '3a3835', .34, 1.), OAK
mat('clothes', 'c9bda8', .92, tex='clothes.png', double=True); STEEL = 'lib_steel_brushed'
WHITE, SKY, GING, DENIM, HERR, CAMEL, OLIVE, PIN, FLORAL, FLORA2, RUST, FOREST, CABLE, MARL, BRETON, DOTS = range(16)
def cuv(cell, a, b): a = .012 + .976 * min(1, max(0, a)); b = .004 + .992 * min(1, max(0, b)); return ((cell % 8 + a) / 8, 1 - (cell // 8 + b) / 2)

# ---------------------------------------------------------------- clothes
def hanger(m, w=.38, slim=False):
    m.add(tube([(0, -.062, 0), (0, -.024, 0), (0, -.012, .012), (0, .001, .004), (0, .001, -.007), (0, -.007, -.012)], .0016, 4), STEEL); h = w / 2
    m.add(tube(catmull([(0, -.132, -h), (0, -.094, -h * .55), (0, -.066, 0), (0, -.094, h * .55), (0, -.132, h)], 2), .0055 if slim else .0075, 5, flat=1.05), 'wood_light' if not slim else 'black_matte')
KIND = dict(shirt=(.225, .76, .046, .57), jacket=(.235, .75, .066, .60), coat=(.235, 1.08, .070, .60), knit=(.225, .66, .056, .54), dress=(.185, 1.22, .050, .15), gown=(.165, 1.36, .052, 0), blouse=(.200, .66, .044, .46))
def hung(m, at, kind, cell, L=None, ry=0., seed=None, th=None, nu=13, nv=16, hem=1., lim=None):
    """One piece on a hanger at the rail (`at` = top of the rail), shoulders along z. Front and back share a fabric cell; folds deepen towards the hem. lim: the boards left and right, against which the cloth is pressed."""
    ca, sa = cos(rad(ry)), sin(rad(ry))
    def press(x, y, z):
        X = at[0] + x * ca + z * sa; Y = X
        if lim: Y = min(X, lim[1] - .025 * math.exp(-max(0, X - lim[1] + .025) / .025) if X > lim[1] - .025 else X); Y = lim[0] + .025 * math.exp(-(lim[0] + .025 - Y) / .025) if Y < lim[0] + .025 else Y
        return (x + (Y - X) * ca, y, z + (Y - X) * sa)
    hw, l0, t0, sleeve = KIND[kind]; L = L or l0; th = th or t0; sd = random.uniform(0, 99) if seed is None else seed; fem = kind in ('dress', 'gown'); top = -.070; drop = .060
    def half(y):
        if y < drop: return .050 + (hw - .050) * (y / drop) ** .8 if kind != 'gown' else .075 + (hw - .075) * (y / drop)
        if fem: return float(np.interp(y, [drop, .20, .40, .56, L], [hw, hw * .93, hw * .74, hw * .98, hw * 1.42 * hem]))
        return hw * (1 + (.16 if kind == 'coat' else .05) * (y - drop) / L + .012 * sin(y * 9 + sd))
    with m.at(*at, 0, ry, 0):
        hanger(m, hw * 1.72, fem)
        def body(u, v):
            y = L * u ** 1.12; a = tau * v; s, c = sin(a), cos(a); w = half(y); z = w * math.copysign(abs(c) ** .75, c); k = smoothstep(.08, L * .95, y); f = (.007 + .013 * fem + .004 * (kind == 'coat')) * k; t = (.011 + (th * .5 - .011) * smoothstep(0, .16, y)) * (1 + .22 * N(y * 3, sd, 1)) * (1 + .5 * fem * k)
            x = t * s + f * (sin(z / .034 + sd + 1.6 * N(y * 1.6, sd, 0)) + .7 * N(z * 15 + sd, y * 2.2, 0)) + .005 * N(z * 28, y * 11 + sd, 3); return (x, top - y - .012 * smoothstep(.3, 1, u) * N(z * 6 + sd, 9, 0), z)
        R = [i / nu for i in range(nu + 1)]; belt = fem and random.random() < .7 or kind == 'coat'; cuts = [(R, 'clothes', cell)]
        if belt: # a band of its own rows, so that it lies on the cloth
            yb = .40 if fem else .46; b0, b1 = (yb / L) ** (1 / 1.12), ((yb + .030) / L) ** (1 / 1.12); cuts = [([u for u in R if u < b0 - .025] + [b0], 'clothes', cell), ([b0, b1], 'clothes' if kind == 'coat' else random.choice(['brown', 'black_matte', 'tan']), cell), ([b1] + [u for u in R if u > b1 + .025], 'clothes', cell)]
        for k, (rw, mt, ce) in enumerate(cuts): at_ = lambda u: rw[round(u * (len(rw) - 1))]; m.add(grid(lambda u, v: tuple(np.array(body(at_(u), v)) * ([1.06, 1, 1.01] if k == 1 else 1)), len(rw) - 1, nv, lambda u, v: cuv(ce, .9, .92) if k == 1 else cuv(ce, abs(cos(tau * v)) ** .75, at_(u) ** 1.12), closed_v=True).warp(press), mt, smooth=75)
        if not fem or kind == 'dress' and sleeve > .3: # collar or neckband
            r0, h = (.052, .034) if kind in ('shirt', 'jacket', 'coat') else (.056, .014)
            m.add(grid(lambda u, v: ((.017 + .011 * u) * sin(tau * v), top + .008 + h * (1 - u) * (1 - .4 * (cos(tau * v) > .6)) - .014 * u, (r0 + .012 * u) * cos(tau * v)), 2, 12, lambda u, v: cuv(cell, .2 + .1 * abs(cos(tau * v)), .06 + .02 * u), closed_v=True), 'clothes', smooth=60)
        if sleeve:
            for sg in (-1, 1):
                d = N(sd, 3, sg); P = np.array([(.010 * d * t - .010 * t * t * sg, top - drop - .004 - sleeve * t, sg * (hw - .014 + .026 * sin(t * 2.5) - .008 * t)) for t in np.linspace(0, 1, 9)])
                def slv(u, v): i = min(7, int(u * 8)); f = u * 8 - i; p = P[i] * (1 - f) + P[i + 1] * f; a = tau * v; r = (.054 if kind in ('coat', 'jacket') else .047) * (1 - .36 * u * min(1, sleeve / .5)) * (.5 + .5 * smoothstep(0, .13, u)); q = 1 + .17 * N(u * 8 + sd, 2.5 * min(v, 1 - v) * 2, sg); return (p[0] + r * .60 * cos(a) * q + .003 * sin(u * 21 + sd), p[1], p[2] + r * sin(a) * q)
                m.add(grid(slv, 8, 8, lambda u, v: cuv(cell, .35 + .6 * abs(2 * v - 1), .06 + u * .55 * sleeve / .57), closed_v=True).flip().warp(press), 'clothes', smooth=75)
def slacks(m, at, cell, L=.50, W=.17, ry=0.):
    """Trousers folded over the bar of a hanger."""
    sd = random.uniform(0, 99)
    with m.at(*at, 0, ry, 0):
        m.add(tube([(0, -.055, 0), (0, -.024, 0), (0, -.012, .012), (0, .001, .004), (0, .001, -.007), (0, -.007, -.012)], .0016, 4), STEEL); m.add(tube([(0, -.055, 0), (0, -.14, -.19), (0, -.14, .19), (0, -.055, 0)], .0024, 4), STEEL)
        def f(u, v, o=0): s = 2 * u - 1; y = -.137 - abs(s) ** 1.02 * L * (1 if s > 0 else .93); return (math.copysign(min(1, abs(s) / .05) ** .5, s) * (.010 + .006 * abs(s) + o) + .004 * N(y * 7, v * 4, sd), y + o * .5, (2 * v - 1) * W * (1 - .10 * abs(s)) + .006 * N(y * 4, sd, 7))
        for o in (0, .008): m.add(grid(lambda u, v: f(u, v, o), 14, 6, lambda u, v: cuv(cell, .1 + .85 * abs(2 * v - 1), .1 + .8 * abs(2 * u - 1))), 'clothes', smooth=70)
def rail(m, x0, x1, y, z, mt=STEEL):
    m.add(tube([(x0, y, z), (x1, y, z)], .0125, 10), mt)
    for x, s in ((x0, 1), (x1, -1)): m.add(cyl(.020, .006, 14, .001).rot(0, 0, 90), mt, at=(x + s * .003 - .003, y, z))
def row(m, x0, x1, y, z, items, lim, wob=5):
    """Clothes along a rail from x0 to x1 (metres), spread evenly by thickness."""
    tk = [{'coat': .066, 'jacket': .060, 'knit': .052, 'dress': .054, 'gown': .056, 'slacks': .036}.get(i[0], .043) for i in items]; gap = (x1 - x0 - sum(tk)) / max(1, len(items) - 1); x = x0
    for (k, c, *a), t in zip(items, tk):
        at = (x + t / 2, y + .0125, z + random.uniform(-.006, .006)); yaw = random.uniform(-wob, wob); x += t + gap * random.uniform(.8, 1.2)
        if k == 'slacks': slacks(m, at, c, *(a or [.50]), ry=yaw)
        else: hung(m, at, k, c, *(a or [None]), ry=yaw + random.choice((0, 180)), lim=lim)
def pump(m, x, y, z, col, sole='black', h=.070, L=.245, yaw=0):
    """A pair of heeled shoes, toes towards +z."""
    for s in (-1, 1):
        with m.at(x + s * .050, y, z, 0, yaw + s * 3, 0):
            a = math.degrees(math.atan2(h, L * .62)); m.add(tube([(0, h + .004, -L * .40), (0, h * .4, -L * .385), (0, 0, -L * .38)], [.0135, .0065, .0050], 8), col)
            with m.at(0, 0, L * .20, 0, 0, 0):
                with m.at(0, 0, 0, a, 0, 0): shoe(m, 0, .0, -L * .25, 0, 'loafer', col, sole, L, -s)
def boots(m, x, y, z, col, h=.34, yaw=0):
    for s in (-1, 1):
        with m.at(x + s * .056, y, z + random.uniform(-.008, .008), 0, yaw + s * 4, 0):
            shoe(m, 0, 0, 0, 0, 'chelsea', col, 'black', .27, -s); sd = random.uniform(0, 9)
            m.add(grid(lambda u, v: ((.036 + .017 * u ** .7) * cos(tau * v) * (1 + .05 * N(u * 7, sd, cos(tau * v))), .10 + (h - .10) * u, -.075 + (.046 + .010 * u) * sin(tau * v) * (1 + .05 * N(u * 9, sd, sin(tau * v))) + .010 * u), 7, 12, closed_v=True).flip(), col, smooth=80); m.add(lathe([(.050, 0), (0, .0005)], 12), 'black', at=(0, h - .012, -.066))
def bag(m, x, y, z, w, h, d, col, trim='tan', yaw=0, handle=.11):
    with m.at(x, y, z, 0, yaw, 0):
        m.add(rbox(w, h, d, .018, 3).warp(lambda a, b, c: (a * (1 - .16 * (b / h + .5)), b, c * (1 - .42 * (b / h + .5)) + .004 * sin(a * 40))), col, at=(0, h / 2, 0), smooth=70); m.add(prism(rrect(w * .80, h * .50, .02, 3), .004, .001, 'z', 'x'), col, at=(0, h * .73, d * .335)); m.box(-.014, .014, h * .47, h * .53, d * .36, d * .39, 'lib_steel_brushed', .002)
        for q in (-1, 1): m.add(tube(catmull([(-w * .26, h - .02, q * d * .27), (-w * .22, h + handle * .6, q * d * .20), (0, h + handle, q * d * .14), (w * .22, h + handle * .6, q * d * .20), (w * .26, h - .02, q * d * .27)], 4), .0048, 6), trim)
def hatbox(m, x, y, z, r, h, col='cream', band='rust'):
    m.add(lathe([(0, 0), (r - .003, 0), (r, .003), (r, h - .045), (0, h - .045)], 36), col, at=(x, y, z)); m.add(lathe([(r + .0005, h - .048), (r + .004, h - .046), (r + .004, h - .003), (r + .001, h), (0, h)], 36), band, at=(x, y, z), smooth=40); m.box(x - .010, x + .010, y + .002, y + h - .046, z + r - .0005, z + r + .0015, band, .0004)
    m.add(tube(catmull([(x - .05, y + h + .004, z), (x - .02, y + h + .020, z + .01), (x, y + h + .003, z), (x + .02, y + h + .020, z + .01), (x + .05, y + h + .004, z)], 4), .006, 6, flat=.3), band)
def linen_box(m, x, y, z, w, h, d, mt='lib_linen@b'): box_storage(m, x, y, z, w, h, d, mt); m.box(x - .028, x + .028, y + h * .42, y + h * .42 + .020, z + d / 2, z + d / 2 + .004, 'tan', .0015); 
def pile(m, x, y, z, w, d, n, cols=('cream', 'charcoal', 'camel', 'forest', 'grey', 'navy', 'rust', 'sky', 'stone', 'blush'), t=.040):
    """Folded jumpers: knitted ones alternate with plain cloth."""
    return folded(m, x, y, z, w, d, [(random.uniform(.8, 1.15) * t, 'lib_linen@b' if i % 3 == 1 else f'{random.choice(cols)}:cloth') for i in range(n)])

# ---------------------------------------------------------------- joinery
def sunk(m, x0, x1, y0, y1, z, mt=A_, d=.011):
    """Moulding and sunk panel inside a frame: steps from the frame's face at z down to z - d."""
    R = [(0, 0), (.0030, -.0006), (.0075, -.0050), (.0110, -.0056), (.0130, -d)]; V = [(q[0], q[1], z + dz) for i, dz in R for q in ((x0 + i, y0 + i), (x1 - i, y0 + i), (x1 - i, y1 - i), (x0 + i, y1 - i))]; F = [(4 * k + j, 4 * k + (j + 1) % 4, 4 * k + 4 + (j + 1) % 4, 4 * k + 4 + j) for k in range(4) for j in range(4)] + [(16, 17, 18, 19)]
    m.add(Part(V, F).uvbox('y'), mt, smooth=25)
def pdoor(m, x0, x1, y0, y1, z, cuts=(), mt=A_, f=.072, t=.021, cols=1):
    """Framed door with sunk panels; cuts: heights of the middle rails."""
    m.box(x0, x0 + f, y0, y1, z - t, z, mt, .0014, 'y'); m.box(x1 - f, x1, y0, y1, z - t, z, mt, .0014, 'y'); ys = [y0] + [c - f / 2 for c in cuts] + [y1 - f]; w = (x1 - x0 - f * (cols + 1)) / cols
    for i, y in enumerate(ys): m.box(x0 + f, x1 - f, y, y + f, z - t, z, mt, .0014 if i in (0, len(ys) - 1) else .0008, 'x')
    for a, b in zip(ys, ys[1:]):
        for c in range(cols): xa = x0 + f + c * (w + f); sunk(m, xa, xa + w, a + f, b, z, mt); c and m.box(xa - f, xa, a + f, b, z - t, z, mt, .0008, 'y')
def mdoor(m, x0, x1, y0, y1, z, f=.030, mt=A_, t=.021):
    """The same door with a mirror in a slim frame."""
    for a, b in ((x0, x0 + f), (x1 - f, x1)): m.box(a, b, y0, y1, z - t, z, mt, .0014, 'y')
    for a, b in ((y0, y0 + f), (y1 - f, y1)): m.box(x0 + f, x1 - f, a, b, z - t, z, mt, .0014, 'x')
    m.box(x0 + f - .002, x1 - f + .002, y0 + f - .002, y1 - f + .002, z - t + .001, z - .007, BLK, .0004); m.add(quad(x1 - x0 - 2 * f, y1 - y0 - 2 * f), 'mirror_silver', at=((x0 + x1) / 2, y0 + f, z - .0065))
def bar_v(m, x, y, z, ln=.30, mt=C_):
    m.add(tube([(x, y - ln / 2, z + .027), (x, y + ln / 2, z + .027)], .0055, 10), mt)
    for q in (-1, 1): m.add(cyl(.0045, .028, 10, .0005).rot(90, 0, 0), mt, at=(x, y + q * (ln / 2 - .03), z)); m.add(cyl(.009, .0025, 12, .0005).rot(90, 0, 0), mt, at=(x, y + q * (ln / 2 - .03), z))
def ring_knob(m, x, y, z, mt=C_): m.add(lathe([(0, 0), (.011, 0), (.010, .003), (.0055, .006), (.0055, .014), (.0135, .021), (.0145, .025), (.011, .029), (0, .030)], 18).rot(90, 0, 0), mt, at=(x, y, z), smooth=60)
H, FACE = 2.35, .600
def carcass(m, W, y1=2.262, stile=.030):
    """Body, plinth and cornice; the front between them is y .098 .. y1."""
    x = W / 2; m.box(-x, -x + .018, 0, H - .06, 0, .574, A_, .001, 'y'); m.box(x - .018, x, 0, H - .06, 0, .574, A_, .001, 'y'); m.box(-x + .018, x - .018, H - .078, H - .06, 0, .574, A_, .0005, 'x'); m.box(-x + .018, x - .018, .09, y1, 0, .012, 'black_matte', .0005); m.box(-x + .018, x - .018, .096, y1, .530, .535, 'black_matte', .0004)
    for s in (-1, 1): m.box(min(s * x, s * (x - stile)), max(s * x, s * (x - stile)), .092, y1 + .004, .572, FACE, A_, .0012, 'y')
    m.add(prism([(.57, 0), (.602, 0), (.602, .070), (.5990, .076), (.5950, .080), (.5935, .092), (.57, .092)][::-1], W, .0004, 'x', 'z').uvbox('x'), A_, at=(-x, 0, 0), smooth=35)
    m.add(prism([(0, y1), (FACE, y1), (FACE, y1 + .026), (.6040, y1 + .029), (.6040, y1 + .036), (.6080, y1 + .046), (.6160, y1 + .058), (.6220, y1 + .064), (.6220, H), (0, H)][::-1], W, .0004, 'x', 'z').uvbox('x'), A_, at=(-x, 0, 0), smooth=35)
def closet_hinged(m, W, n, mirror=(), drawers=(), pat=None):
    carcass(m, W); g = .0016; x0 = -W / 2 + .030; w = (W - .060) / n; y0, ym, y1 = .098, 1.880, 2.258
    for i in range(n):
        a, b = x0 + w * i + g, x0 + w * (i + 1) - g; left = i % 2 == 0 and n > 1; hx = b - .036 if left else a + .036; lo = .640 if i in drawers else y0
        if i in mirror: mdoor(m, a, b, lo, ym - g, FACE)
        else: pdoor(m, a, b, lo, ym - g, FACE, (.86,) if lo < .2 else (1.02,))
        bar_v(m, hx if i not in mirror else (b - .015 if left else a + .015), 1.06, FACE, .26); pdoor(m, a, b, ym + g, y1, FACE, (), f=.060); ring_knob(m, hx, ym + .034, FACE)
    if drawers:
        a, b = x0 + w * drawers[0] + g, x0 + w * (drawers[-1] + 1) - g; h = (.640 - y0) / 2
        for k in range(2):
            pdoor(m, a, b, y0 + h * k + g, y0 + h * (k + 1) - g, FACE, (), f=.052)
            for q in (.25, .75): ring_knob(m, a + (b - a) * q, y0 + h * (k + .5), FACE)
def closet_sliding(m, W, n, mirror):
    """Doors in two planes behind a pelmet; odd ones run in front."""
    y1 = 2.262; carcass(m, W); x0, x1 = -W / 2 + .030, W / 2 - .030; lap = .045; w = (x1 - x0 + lap * (n - 1)) / n; m.box(x0, x1, .092, .100, .520, .598, BLK, .001, 'x'); front = [i for i in range(n) if (i % 2 == 0) == (n == 3)]
    for z in (.537, .577): m.box(x0, x1, .100, .104, z - .002, z + .002, STEEL, .0005)
    for i in range(n):
        a = x0 + (w - lap) * i; b = a + w; z = .597 if i in front else .563; a += .001 if i == 0 else 0; b -= .001 if i == n - 1 else 0
        if i in mirror: mdoor(m, a, b, .106, y1 - .002, z, .026, C_)
        else: pdoor(m, a, b, .106, y1 - .002, z, (.86, 1.62) if w < .9 else (.86,), f=.080, cols=1 if w < .9 else 2)
        for hx, on in ((a + .042, i > 0), (b - .042, i < n - 1)):   # slim recessed pulls where one takes hold
            if on and i not in mirror: m.add(prism(rrect(.026, .24, .013, 5), .0035, .001, 'z', 'y'), C_, at=(hx, 1.10, z)); m.add(prism(rrect(.017, .226, .0085, 5), .0004, 0, 'z', 'y'), 'black_matte', at=(hx, 1.10, z + .0034), smooth=0)
T_AC = dict(a='#dcd6c8', c='#a5814d')
def closed(name, tags, **t):
    def deco(f): return model(name, 'back', 'storage', '--proxy 160', tags=['closet', 'wardrobe', 'built in', *tags], tints={**T_AC, **t})(f)
    return deco
@closed('closet_60', ['one door', 'coats'])
def _(m): closet_hinged(m, .60, 1)
@closed('closet_100', ['two doors', 'panelled'])
def _(m): closet_hinged(m, 1.0, 2)
@closed('closet_100_mirror', ['two doors', 'mirror'])
def _(m): closet_hinged(m, 1.0, 2, mirror=(1,))
@closed('closet_150', ['sliding', 'mirror'])
def _(m): closet_sliding(m, 1.5, 2, (0,))
@closed('closet_200', ['four doors', 'drawers', 'panelled'])
def _(m): closet_hinged(m, 2.0, 4, drawers=(1, 2))
@closed('closet_200_mirror', ['sliding', 'mirror'])
def _(m): closet_sliding(m, 2.0, 2, (1,))
@closed('closet_240', ['sliding', 'mirror', 'three doors'])
def _(m): closet_sliding(m, 2.4, 3, (1,))

# ---------------------------------------------------------------- open fittings
OD, OH, TT, SH = .56, 2.30, .022, 2.000   # depth, height, board, height of the hat shelf (its top)
def gable(m, x): m.box(x - TT / 2, x + TT / 2, 0, OH, .010, OD, OAK, .0015, 'y')
def shell(m, W, xs, back=True):
    """Painted back, oak gables at the two ends and at xs, plinth, hat shelf and a top with a strip of light under its front."""
    x = W / 2; back and m.box(-x + .002, x - .002, .07, OH - .002, 0, .012, A_, .0005, 'y'); [gable(m, q) for q in (-x + TT / 2, *xs, x - TT / 2)]; e = [-x + TT / 2, *xs, x - TT / 2]
    for a, b in zip(e, e[1:]):
        a += TT / 2; b -= TT / 2; m.box(a, b, OH - TT, OH, .012, OD - .001, OAK, .0015, 'x'); m.box(a, b, SH - TT, SH, .012, OD - .030, OAK, .0015, 'x'); m.box(a, b, .055, .055 + TT, .012, OD - .004, OAK, .0015, 'x'); m.box(a, b, 0, .055, OD - .045, OD - .030, A_, .001, 'x')
        for y, z in ((OH - TT, OD - .030), (SH - TT, OD - .060)): m.box(a + .01, b - .01, y - .009, y, z, z + .016, STEEL, .001, 'x'); m.box(a + .012, b - .012, y - .0105, y - .0088, z + .002, z + .014, 'emit_panel', .0003, 'x')
def shine(m, W, lm=360, n=1):
    for i in range(n): m.light((-W / 2 + W * (i + .5) / n, SH - .04, OD - .05), round(lm / n), 2900, 'spot', (0, -1, -.35), 130)
def shelf(m, a, b, y, zf=OD - .02): m.box(a, b, y - .018, y, .012, zf, OAK, .0015, 'x')
def drawers(m, a, b, y0, y1, n, zf=OD - .004):
    h = (y1 - y0) / n; m.box(a, b, y0, y1, .012, zf - .022, 'black_matte', .0005)
    for i in range(n): c = (a + b) / 2; y = y0 + h * i; m.box(a + .002, b - .002, y + .0015, y + h - .0015, zf - .020, zf, OAK, .0015, 'x', (.3, .1 + y), world=True); m.add(prism(rrect(min(.16, (b - a) * .4), .012, .004, 2), .014, .001, 'z', 'x'), STEEL, at=(c, y + h - .034, zf))
def tray(m, x, y, z, w=.34, d=.26):
    """Velvet tray on the drawers: watch, rings, a chain, folded spectacles, perfume."""
    m.box(x - w / 2, x + w / 2, y, y + .006, z - d / 2, z + d / 2, 'forest:cloth', .001)
    for a, b, c, e in ((-w / 2, w / 2, -d / 2, -d / 2 + .008), (-w / 2, w / 2, d / 2 - .008, d / 2), (-w / 2, -w / 2 + .008, -d / 2, d / 2), (w / 2 - .008, w / 2, -d / 2, d / 2)): m.box(x + a, x + b, y, y + .026, z + c, z + e, OAK, .001)
    m.add(tube(arc_pts((x - .09, y + .026, z), .026, 0, 360, 18, 'xy')[:-1], .0050, 5, closed=True, flat=.5), 'brown'); m.add(cyl(.018, .008, 18, .001).rot(90, 0, 0), STEEL, at=(x - .09, y + .050, z + .004)); m.add(tube(catmull([(x + .01, y + .009, z + .06), (x + .05, y + .009, z + .02), (x + .03, y + .009, z - .04), (x + .09, y + .009, z - .06), (x + .11, y + .009, z + .01), (x + .07, y + .009, z + .07)], 6, closed=True), .0018, 4, closed=True), 'lib_steel_brushed')
    vessel(m, curve_prof([(.022, 0), (.024, .010), (.024, .050), (.012, .062), (.010, .070)], 2), 'blush', (x + w / 2 + .05, y, z + .03), 18, .002, .002); m.add(cyl(.013, .026, 14, .001), 'lib_steel_brushed', at=(x + w / 2 + .05, y + .070, z + .03)); vessel(m, [(.020, 0), (.020, .072), (.008, .080)], 'teal', (x + w / 2 + .10, y, z - .04), 16, .002, .002); m.add(cyl(.010, .022, 12, .001), 'black', at=(x + w / 2 + .10, y + .080, z - .04))
T_AB = dict(a='#e7e2d6', b='#b9a58a', c='#a5814d')
@model('closet_open_100', 'back', 'storage', '--proxy 700 --tex 1024 --ratio 0.80 --error 0.002 --soft clothes,palette,lib_linen', tags=['closet', 'open', 'walk-in', 'clothes', 'long hanging', 'shoes'], tints=T_AB)
def _(m):
    shell(m, 1.0, ()); x0, x1 = -.478, .478; ry = 1.905; rail(m, x0, x1, ry, OD / 2 + .01); shelf(m, x0, x1, .300)
    row(m, x0 + .02, x1 - .165, ry, OD / 2 + .01, [('coat', CAMEL, 1.12), ('coat', HERR, 1.06), ('dress', FOREST, 1.24), ('gown', RUST, 1.40), ('dress', FLORA2, 1.18), ('gown', DOTS, 1.34), ('dress', BRETON, 1.02), ('jacket', PIN, .74), ('blouse', WHITE), ('blouse', SKY)], (x0 + .003, x1 - .003))
    m.add(tube([(x1, 1.80, OD - .10), (x1 - .045, 1.80, OD - .10), (x1 - .045, 1.812, OD - .10)], .005, 6), STEEL); hung(m, (x1 - .128, ry + .0125, OD / 2 + .02), 'dress', FLORAL, 1.20, ry=40, seed=4., lim=(x0, x1 - .003))   # tonight's dress, turned to the room
    y = .077; pump(m, -.38, y, .30, 'red'); pair(m, -.14, y, .32, 'sneaker', 'white', 'white', L=.25); pair(m, .10, y, .32, 'loafer', 'tan', 'brown', L=.25); boots(m, .35, y, .28, 'brown', .215)
    y = .300; pump(m, -.36, y, .30, 'black'); pump(m, -.12, y, .30, 'blush', 'cream'); pair(m, .12, y, .31, 'loafer', 'navy', 'black', L=.245); pump(m, .36, y, .30, 'camel', 'brown', .045)
    y = SH; hatbox(m, -.31, y, .27, .150, .19, 'cream', 'rust'); hatbox(m, -.31, y + .195, .27, .118, .075 + .0, 'sky', 'navy'); hat(m, .00, y + .002, .28, 'straw:cloth', 0); bag(m, .30, y, .28, .28, .165, .12, 'brown', 'tan', -8, .07); shine(m, 1.0)
@model('closet_open_150', 'back', 'storage', '--proxy 800 --tex 1024 --ratio 0.60 --error 0.002 --soft clothes,palette,lib_linen', tags=['closet', 'open', 'walk-in', 'clothes', 'double hanging', 'drawers'], tints=T_AB)
def _(m):
    c = .165; shell(m, 1.5, (c,)); x0, x1 = -.728, c - TT / 2; r1, r2 = 1.915, 1.010; z = OD / 2 + .01; rail(m, x0, x1, r1, z); rail(m, x0, x1, r2, z); shelf(m, x0, x1, 1.075, OD - .06)
    row(m, x0 + .02, x1 - .06, r1, z, [('jacket', HERR), ('jacket', PIN), ('shirt', WHITE), ('shirt', WHITE), ('shirt', SKY), ('shirt', DENIM), ('shirt', GING), ('shirt', OLIVE), ('shirt', SKY), ('knit', MARL), ('shirt', WHITE)], (x0 + .003, x1 - .003))
    row(m, x0 + .03, x1 - .10, r2, z, [('slacks', PIN, .50), ('slacks', HERR, .50), ('slacks', OLIVE, .50), ('slacks', CAMEL, .49), ('slacks', DENIM, .49), ('slacks', DENIM, .50), ('shirt', GING, .74), ('shirt', DENIM, .74), ('jacket', OLIVE, .72)], (x0 + .003, x1 - .003)); y = .077; pair(m, -.58, y, .31, 'loafer', 'brown', 'black'); pair(m, -.33, y, .31, 'sneaker', 'navy', 'white'); pair(m, -.07, y, .31, 'chelsea', 'tan', 'brown')
    a, b = c + TT / 2, .728; cx = (a + b) / 2; drawers(m, a, b, .077, .80, 4); shelf(m, a, b, .82, OD - .004); tray(m, cx - .05, .82, .36); shelf(m, a, b, 1.21); shelf(m, a, b, 1.60); pile(m, cx - .13, 1.21, .28, .24, .32, 6); pile(m, cx + .135, 1.21, .28, .24, .32, 5, t=.046); pile(m, cx - .13, 1.60, .28, .24, .32, 5, t=.026); pile(m, cx + .135, 1.60, .28, .24, .32, 4, t=.050)
    y = SH; [linen_box(m, x, y, .29, .36, .21, .40) for x in (-.50, -.11)]; bag(m, .45, y, .28, .42, .19, .22, 'charcoal', 'black', 5, .05); shine(m, 1.5, 480, 2)
@model('closet_open_200', 'back', 'storage', '--proxy 1000 --tex 1024 --ratio 0.45 --error 0.003 --soft clothes,palette,lib_linen', tags=['closet', 'open', 'walk-in', 'clothes', 'for two', 'drawers', 'shoes'], tints=T_AB)
def _(m):
    a, b = -.190, .330; shell(m, 2.0, (a, b)); z = OD / 2 + .01; ry = 1.915; x0, x1 = -.978, a - TT / 2; rail(m, x0, x1, ry, z); shelf(m, x0, x1, .290)
    row(m, x0 + .02, x1 - .165, ry, z, [('coat', CAMEL, 1.14), ('coat', PIN, 1.05), ('gown', FLORA2, 1.38), ('dress', RUST, 1.20), ('gown', FOREST, 1.40), ('dress', DOTS, 1.12), ('blouse', FLORAL), ('blouse', WHITE)], (x0 + .003, x1 - .003)); hung(m, (x1 - .125, ry + .0125, z + .02), 'dress', FLORAL, 1.22, ry=40, seed=4., lim=(x0, x1 - .003))
    y = .077; pump(m, x0 + .12, y, .30, 'red'); pair(m, x0 + .37, y, .31, 'sneaker', 'white', 'white', L=.25); boots(m, x0 + .63, y, .28, 'brown', .205); y = .290; pump(m, x0 + .13, y, .30, 'black'); pump(m, x0 + .38, y, .30, 'blush', 'cream'); pair(m, x0 + .63, y, .31, 'loafer', 'tan', 'brown', L=.245)
    p, q = a + TT / 2, b - TT / 2; cx = (p + q) / 2; drawers(m, p, q, .077, .92, 4); shelf(m, p, q, .94, OD - .004); tray(m, cx - .055, .94, .36); shelf(m, p, q, 1.33); shelf(m, p, q, 1.68); pile(m, cx - .125, 1.33, .28, .235, .32, 5); pile(m, cx + .125, 1.33, .28, .235, .32, 6, t=.032); bag(m, cx - .02, 1.68, .28, .30, .17, .13, 'rust', 'tan', 10, .08)
    p, q = b + TT / 2, .978; r2 = 1.010; rail(m, p, q, ry, z); rail(m, p, q, r2, z); shelf(m, p, q, 1.075, OD - .06); row(m, p + .02, q - .04, ry, z, [('jacket', HERR), ('shirt', WHITE), ('shirt', SKY), ('shirt', GING), ('shirt', DENIM), ('shirt', WHITE), ('knit', MARL), ('shirt', OLIVE)], (p + .003, q - .003)); row(m, p + .02, q - .06, r2, z, [('slacks', HERR, .50), ('slacks', PIN, .50), ('slacks', CAMEL, .50), ('slacks', DENIM, .49), ('slacks', OLIVE, .5), ('shirt', DENIM, .74), ('jacket', PIN, .72)], (p + .003, q - .003))
    y = .077; pair(m, p + .17, y, .31, 'loafer', 'brown', 'black'); pair(m, p + .45, y, .31, 'sneaker', 'navy', 'white'); y = SH; hatbox(m, x0 + .19, y, .27, .150, .19, 'cream', 'rust'); hat(m, x0 + .53, y + .002, .28, 'straw:cloth', 0); linen_box(m, cx, y, .29, .38, .21, .40); linen_box(m, p + .19, y, .29, .30, .21, .40); pile(m, p + .48, y, .28, .24, .32, 3, t=.055); shine(m, 2.0, 600, 2)
@model('closet_corner_100', 'back', 'storage', '--proxy 800 --tex 1024 --ratio 0.80 --error 0.002 --soft clothes,palette,lib_linen', tags=['closet', 'open', 'walk-in', 'corner', 'clothes'], tints=T_AB, keep=True, footprint='L in 1.00 x 1.00 with the room corner at (-0.50, 0), legs 0.56 deep. Runs continue at x = +0.50 facing +Z, and at z = 1.00 turned +90 degrees, facing +X. For a right-hand corner turn the model by -90 degrees.')
def _(m):
    X = -.5; x1 = .5 - TT; z1 = 1.0 - TT; c = X + OD; m.box(X + .002, .5 - .002, .07, OH - .002, 0, .012, A_, .0005, 'y'); m.box(X, X + .012, .07, OH - .002, .012, 1.0 - .002, A_, .0005, 'y'); m.box(x1, .5, 0, OH, .010, OD, OAK, .0015, 'y'); m.box(X + .010, X + OD, 0, OH, z1, 1.0, OAK, .0015, 'y')
    def ell(y, t, d): m.add(prism([(X + .012, .012), (x1, .012), (x1, d), (X + d, d), (X + d, z1), (X + .012, z1)][::-1], t, .0015, 'y', 'x'), OAK, at=(0, y - t, 0))
    ell(OH, TT, OD - .001); ell(SH, TT, OD - .030); ell(.077, TT, OD - .004); m.box(c - .045, x1, 0, .055, OD - .045, OD - .030, A_, .001, 'x'); m.box(c - .045, c - .030, 0, .055, OD - .045, z1, A_, .001, 'z')
    for y, d in ((OH - TT, .030), (SH - TT, .060)): m.box(c - d, x1 - .01, y - .009, y, OD - d, OD - d + .016, STEEL, .001, 'x'); m.box(c - d, x1 - .012, y - .0105, y - .0088, OD - d + .002, OD - d + .014, 'emit_panel', .0003, 'x'); m.box(c - d, c - d + .016, y - .009, y, OD - d + .016, z1 - .01, STEEL, .001, 'z'); m.box(c - d + .002, c - d + .014, y - .0105, y - .0088, OD - d + .014, z1 - .012, 'emit_panel', .0003, 'z')
    m.light((c - .05, SH - .04, OD - .05), 380, 2900, 'spot', (.0, -1, .0), 140); ry = 1.915; rail(m, X + .012, x1, ry, .29)   # long things in the corner itself, reached from the side
    row(m, X + .10, x1 - .02, ry, .29, [('coat', PIN, 1.10), ('coat', HERR, 1.12), ('coat', CAMEL, 1.14), ('gown', FOREST, 1.40), ('dress', FLORA2, 1.20), ('gown', RUST, 1.36), ('dress', FLORAL, 1.16), ('dress', DOTS, 1.14), ('blouse', SKY)], (X + .015, x1 - .003))
    for y in (.45, .82, 1.19, 1.56): m.box(X + .012, c - .020, y - .018, y, OD + .02, z1, OAK, .0015, 'z')
    gz = OD + .010; m.box(X + .012, c - .010, .077, SH - TT, gz - .009, gz + .009, OAK, .0015, 'y'); zc = (gz + z1) / 2 + .004
    with m.at(X, 0, zc, 0, 90, 0):
        pile(m, 0, .45, .29, .30, .32, 5, t=.050); pile(m, 0, .82, .29, .31, .32, 7, t=.032); linen_box(m, 0, 1.19, .29, .32, .24, .40); pile(m, 0, 1.56, .29, .30, .32, 6, t=.042); boots(m, -.05, .077, .30, 'black', .30, 0)
    y = .077; pump(m, -.02, y, .31, 'red'); pair(m, .18, y, .32, 'sneaker', 'white', 'white', L=.25); boots(m, .37, y, .30, 'tan', .30); hatbox(m, -.25, SH, .27, .155, .19, 'stone', 'forest'); linen_box(m, .27, SH, .29, .36, .21, .40); bag(m, X + .28, SH, .78, .26, .16, .12, 'navy', 'tan', 82, .07)
@model('closet_shoes_60', 'back', 'storage', '--proxy 600 --tex 256 --ratio 0.72 --error 0.004 --soft palette', tags=['shoes', 'open', 'shelves', 'boots', 'bags'], tints=T_AB)
def _(m):
    D = .345; x = .30; t = .020; m.box(-x + .002, x - .002, .07, OH - .002, 0, .010, A_, .0005, 'y'); [m.box(q, q + t, 0, OH, .008, D, OAK, .0015, 'y') for q in (-x, x - t)]; x0, x1 = -x + t, x - t; m.box(x0, x1, OH - t, OH, .010, D - .001, OAK, .0015, 'x'); m.box(x0, x1, .055, .075, .010, D - .004, OAK, .0015, 'x'); m.box(x0, x1, 0, .055, D - .04, D - .025, A_, .001, 'x')
    m.box(x0 + .01, x1 - .01, OH - t - .009, OH - t, D - .03, D - .014, STEEL, .001, 'x'); m.box(x0 + .012, x1 - .012, OH - t - .0105, OH - t - .0088, D - .028, D - .016, 'emit_panel', .0003, 'x'); m.light((0, OH - .05, D + .02), 220, 2900, 'spot', (0, -1, -.12), 110)
    boots(m, -.135, .075, .165, 'brown', .355); boots(m, .135, .075, .165, 'black', .33); Y = [.50, .70, .90, 1.10, 1.30]; a = 13
    S = [((pair, 'sneaker', 'navy', 'white', .27), (pair, 'loafer', 'brown', 'black', .27)), ((pump, 'black'), (pair, 'sneaker', 'white', 'white', .25)), ((pump, 'red'), (pump, 'blush')), ((pair, 'loafer', 'tan', 'brown', .25), (pump, 'camel')), ((pair, 'chelsea', 'tan', 'brown', .27), (pair, 'sneaker', 'grey', 'cream', .27))]
    for y, r in zip(Y, S):
        with m.at(0, y, D / 2 + .004, a, 0, 0):
            m.box(x0, x1, -.016, 0, -.150, .150, OAK, .0015, 'x'); m.box(x0 + .004, x1 - .004, 0, .010, .128, .134, STEEL, .001, 'x')
            for c, (f, *k) in zip((-.137, .137), r):
                if f is pair: pair(m, c, 0, -.004, k[0], k[1], k[2], .104, L=k[3])
                else: pump(m, c, 0, .0, k[0], h=.055, L=.235)
    for y in (1.52, 1.86): m.box(x0, x1, y - .018, y, .010, D - .006, OAK, .0015, 'x')
    bag(m, -.12, 1.52, .17, .25, .17, .11, 'camel', 'brown', 8, .08); bag(m, .155, 1.52, .16, .17, .13, .08, 'forest', 'black', -10, .10); hatbox(m, -.10, 1.86, .175, .140, .17, 'cream', 'rust'); bag(m, .16, 1.86, .17, .20, .21, .10, 'black', 'black', -6, .08)

# ---------------------------------------------------------------- narrow shoe cupboard, dressing table
@model('shoe_cabinet_80', 'back', 'storage', '--proxy 200', tags=['shoes', 'hall', 'narrow', 'tilting fronts'], tints=dict(a='#dcd6c8', c='#a5814d'), top=1.05)
def _(m):
    x, D, H1 = .40, .185, 1.028; m.box(-x, -x + .018, .06, H1, 0, D - .002, A_, .001, 'y'); m.box(x - .018, x, .06, H1, 0, D - .002, A_, .001, 'y'); m.box(-x + .018, x - .018, .06, H1, 0, .010, A_, .0005); m.box(-x + .018, x - .018, .07, H1, D - .032, D - .026, 'black_matte', .0004); m.box(-x, x, H1, 1.05, 0, .20, OAK, .003, 'x'); m.box(-x + .02, x - .02, 0, .06, .02, D - .035, A_, .001)
    h = (H1 - .008 - .066) / 3
    for i in range(3):
        for a, b in ((-x + .020, -.0015), (.0015, x - .020)): y = .066 + h * i; pdoor(m, a, b, y + .0015, y + h - .0015, D + .002, (), f=.046, t=.018); ring_knob(m, (a + b) / 2, y + h - .024, D + .002)
    vessel(m, curve_prof([(.040, 0), (.046, .006), (.082, .030), (.096, .050)], 3), 'ceramic_ink', (-.17, 1.05, .10), 28); m.add(tube(arc_pts((-.175, 1.066, .11), .016, 0, 360, 14, 'xz')[:-1], .0014, 5, closed=True), STEEL); [m.add(rbox(.007, .003, .045, .001), STEEL, at=(-.19 + .02 * k, 1.066 + .003 * k, .085), rot=(8, 30 - 55 * k, 0)) for k in range(2)]
@model('dressing_table_90', 'back', 'storage', '--proxy 420 --tex 512', tags=['dressing table', 'mirror', 'stool', 'drawers', 'light'], tints=dict(a='#e7e2d6', b='#c79f94', c='#a5814d'), top=.75)
def _(m):
    x, D = .45, .42; m.box(-x, x, .728, .75, 0, D, OAK, .003, 'x'); m.box(-x + .02, x - .02, .600, .728, .012, D - .030, A_, .0015, 'x')
    for a, b in ((-x + .022, -.0015), (.0015, x - .022)): m.box(a, b, .604, .725, D - .030, D - .010, A_, .002, 'x'); ring_knob(m, (a + b) / 2, .664, D - .010)
    for s in (-1, 1):
        for z in (.045, D - .055): leg(m, (s * (x - .045), .601, z), (s * (x - .032), z + (.012 if z > .2 else -.012)), .018, .011, OAK, 12)
    # mirror: rounded, in a slim frame, light all round behind its edge
    w, h, y0 = .56, .70, .80; o = rrect(w, h, .10, 10); m.add(prism(rrect(w - .05, h - .05, .08, 8), .020, .001, 'z', 'y'), BLK, at=(0, y0 + h / 2, .004)); m.add(prism(rrect(w - .016, h - .016, .094, 10), .006, .001, 'z', 'y'), 'emit_panel', at=(0, y0 + h / 2, .020), smooth=30); m.add(prism(o, .010, .002, 'z', 'y'), C_, at=(0, y0 + h / 2, .026), smooth=40)
    q = rrect(w - .016, h - .016, .092, 10); m.add(Part([(a, b, 0) for a, b in q], [tuple(range(len(q)))]) if newell(np.array([(a, b, 0) for a, b in q]))[2] > 0 else Part([(a, b, 0) for a, b in q[::-1]], [tuple(range(len(q)))]), 'mirror_silver', at=(0, y0 + h / 2, .0364), smooth=0); m.light((0, y0 + h * .55, .16), 420, 3000)
    with m.at(-.02, .75, .10): m.box(-.10, .10, 0, .006, -.055, .055, 'cream', .002); vessel(m, curve_prof([(.020, 0), (.022, .008), (.022, .040), (.009, .052), (.008, .058)], 2), 'blush', (-.055, .006, .0), 18, .002, .002); m.add(cyl(.011, .024, 14, .001), STEEL, at=(-.055, .064, 0)); vessel(m, [(.016, 0), (.016, .060), (.007, .066)], 'ochre', (.0, .006, -.015), 16, .002, .002); m.add(cyl(.009, .020, 12, .001), 'black', at=(0, .072, -.015)); [m.add(cyl(.007, .050 + .006 * k, 12, .001), c, at=(.045 + .021 * k, .006, .012 - .02 * k)) for k, c in enumerate(('red', 'black', 'rust'))]
    vessel(m, [(.030, 0), (.033, .010), (.035, .085)], 'ceramic_sage', (-.33, .75, .12), 24); [m.add(tube([(-.33 + .012 * cos(k * 2.1), .765, .12 + .012 * sin(k * 2.1)), (-.33 + .034 * cos(k * 2.1), .88 + .012 * (k % 3), .12 + .034 * sin(k * 2.1)), (-.33 + .044 * cos(k * 2.1), .915 + .012 * (k % 3), .12 + .044 * sin(k * 2.1))], [.0025, .0032, .0085], 7), ('wood_light', 'black', 'blush')[k % 3]) for k in range(5)]
    vessel(m, curve_prof([(.022, 0), (.034, .020), (.036, .050), (.018, .080), (.014, .105), (.018, .115)], 3), 'ceramic_cream', (.33, .75, .10), 24); [m.add(tube(catmull([(.33, .85, .10), (.33 + .02 * cos(k * 1.7), .95, .10 + .02 * sin(k * 1.7)), (.33 + .055 * cos(k * 1.7), 1.02 + .02 * (k % 2), .10 + .045 * abs(sin(k * 1.7)))], 3), .0014, 4), 'stem_dry') for k in range(5)]; [m.add(lathe([(0, 0), (.010, .006), (.013, .018), (.008, .028), (0, .030)], 8), 'blush' if k % 2 else 'cream', at=(.33 + .055 * cos(k * 1.7), 1.01 + .02 * (k % 2), .10 + .045 * abs(sin(k * 1.7))), rot=(20 * k - 40, 0, 25)) for k in range(5)]
    # stool, half under the table
    z = .385; m.add(cushion(.36, .085, .32, .040, 10, .012, .003, 3), 'lib_velvet@b', at=(0, .385, z), smooth=80); m.add(prism(rrect(.33, .29, .06, 5), .024, .003), OAK, at=(0, .362, z))
    for s in (-1, 1):
        for e in (-1, 1): leg(m, (s * .125, .364, z + e * .105), (s * .150, z + e * .125), .014, .009, OAK, 10)
