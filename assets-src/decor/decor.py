"""Vessels, books, baskets, mirrors, hobby things, toys, small electronics."""
from props import *; from soft import *; from plants import basket_round, along, head; from storage import thing; from tables import OAK, WAL, BLK, leg
def ball(m, x, y, z, r, mt, sx=1, sy=1, sz=1, n=16, rot=None, smooth=80): return m.add(lathe([(r * sin(t) if 0 < t < pi else 0, -r * cos(t)) for t in np.linspace(0, pi, max(6, n // 2 + 1))], n).scale(sx, sy, sz), mt, at=(x, y, z), rot=rot, smooth=smooth)
# ---------------------------------------------------------------- vessels and bowls
@model('vase_a', 'counter', 'decor', tags=['vase', 'dried grass', 'pampas'])
def _(m):
    vessel(m, curve_prof([(.050, 0), (.078, .05), (.088, .11), (.068, .175), (.034, .215), (.027, .24), (.034, .262)], 5), 'ceramic_sand', n=40); r = random
    for i in range(9):
        yaw = i * 137.5 + r.uniform(-20, 20); H = r.uniform(.40, .56); ln = r.uniform(.05, .17); d = head(yaw, 0); P = catmull([(0, .06, 0), tuple(np.array([0, .26, 0]) + d * .016), tuple(np.array([0, .26 + H * .5, 0]) + d * ln * .45), tuple(np.array([0, .26 + H, 0]) + d * ln * 1.5)], 5); m.add(tube(P, .0013, 4), 'stem_dry', smooth=70); col = r.choice(['cream:cloth', 'straw:cloth', 'stone:cloth', 'cream:cloth'])
        rf = lambda t: .013 * sin(pi * min(1, max(0, (t - .50) / .50)) ** .62) ** .8 + .0008; ts = np.linspace(.50, .995, 9); m.add(tube([tuple(along(P, t)[0]) for t in ts], [rf(t) for t in ts], 6), col, smooth=80); n = 105; V, F = [], []   # a soft core with fine plumes standing off it
        for j in range(n):
            t = .50 + .49 * (j / n) ** .9; q, ax = along(P, t); y2 = j * 137.5; w = .55 + .75 * sin(pi * min(1, (t - .48) / .52) ** .7); a = head(y2, r.uniform(0, 30)); dr = a * .55 + ax * .9; dr /= np.linalg.norm(dr); l = .034 * w * r.uniform(.8, 1.25); sd = np.cross(dr, a + .01); sd /= np.linalg.norm(sd) + 1e-9; q = q + a * rf(t) * .7; k = len(V); V += [q - sd * .0030 * w, q + sd * .0030 * w, q + dr * l - np.array([0, l * .22, 0])]; F.append((k, k + 1, k + 2))
        m.add(Part(V, F, [[(0, 0)] * 3 for f in F]), col, smooth=0)
@model('vase_b', 'counter', 'decor', '--tex 512', tags=['vase', 'eucalyptus', 'glass'])
def _(m):
    P = curve_prof([(.050, 0), (.062, .02), (.066, .08), (.060, .15), (.046, .19), (.044, .215), (.050, .232)], 4); m.add(lathe([(0, 0)] + P, 40), 'glass_clear', smooth=70); m.add(lathe([(0, .006)] + [(r - .004, max(.006, h)) for r, h in P[::1] if h < .14] + [(0, .135)], 28), 'water_vase', smooth=70); r = random
    for i in range(7):
        yaw = i * 137.5 + r.uniform(-20, 20); H = r.uniform(.30, .50); ln = r.uniform(.07, .20); d = head(yaw, 0); S = catmull([tuple(-d * .025 + np.array([0, .02, 0])), tuple(np.array([0, .21, 0]) + d * .022), tuple(np.array([0, .21 + H * .55, 0]) + d * ln * .7), tuple(np.array([0, .21 + H, 0]) + d * ln * 1.45)], 5); m.add(tube(S, list(np.linspace(.0024, .0010, len(S))), 5), 'stem_dry', smooth=70); n = 13
        for j in range(n):
            t = .36 + .64 * j / (n - 1); q, ax = along(S, min(.999, t)); y0 = 90 * j + i * 30
            for s in (0, 180): W = r.uniform(.034, .052) * (1.15 - .75 * (t - .36)); place_leaf(m, leaf(W * 1.05, W, 'round', r.uniform(-.1, .5), .12, 0, 0, 3, 4), 'leaf_euc', tuple(q), y0 + s + r.uniform(-15, 15), r.uniform(5, 45), r.uniform(-15, 15))
mat('water_vase', 'dfe8e6', .05, alpha=.25)
@model('vase_c', 'counter', 'decor', tags=['vase', 'ring', 'sculptural'])
def _(m):
    C = 'lib_ceramic_white'; R = .078; m.add(tube(arc_pts((0, .115, 0), R, 0, 360, 44, 'xy')[:-1], [.034 + .006 * -sin(tau * i / 44) for i in range(44)], 20, closed=True), C, smooth=80); m.add(lathe([(0, 0), (.036, 0), (.038, .003), (.034, .010), (.030, .020), (0, .03)], 32), C, smooth=60); m.add(lathe([(.020, .205), (.017, .225), (.017, .250), (.023, .266), (.021, .268), (.014, .250), (.013, .20)], 28), C, smooth=60)
@model('bowl_a', 'counter', 'decor', '--tex 512', tags=['bowl', 'fruit', 'wood'])
def _(m):
    vessel(m, curve_prof([(.050, 0), (.060, .004), (.112, .030), (.142, .062), (.150, .085)], 5), WAL, n=48, wall=.008, r=.004); L, P = ph1('lemon', tris=420, size=256), ph('food_pears_asian_01', tris=2600, size=256); P = min(P.values(), key=lambda p: abs(p.bounds()[0][0]) + abs(p.bounds()[1][0])) if len(P) > 1 else None; k = .082 / (L.bounds()[1][1] - L.bounds()[0][1]); L.move(0, -(L.bounds()[1][1]) / 2, 0)
    for x, y, z, a, b in ((-.056, .052, .030, 80, 20), (.050, .050, .044, 95, 140), (.010, .052, -.055, 85, 260), (.004, .108, .008, 75, 60)): m.add(L, 'x', at=(x, y, z), rot=(a, b, 0), scale=k, smooth=70)
    if P: lo, hi = P.bounds(); P.move(*(-(lo + hi) / 2)); q = .078 / (hi[0] - lo[0]); [m.add(P, 'x', at=c, rot=r, scale=q, smooth=70) for c, r in (((.078, .062, -.026), (10, 30, -14)), ((-.068, .064, -.040), (-8, 170, 12)))]
# ---------------------------------------------------------------- books and paper
@model('books_stack_a', 'counter', 'decor', '--tex 1024', tags=['books', 'glasses'])
def _(m):
    y = books_stack(m, 0, 0, 0, 4, ALL, 9, cover=3); g = ph1('round_spectacles', tris=900, size=256); lo, hi = g.bounds(); m.add(g, 'x', at=(.01, y + .0002, .01), rot=(0, 24, 0), scale=.135 / (hi[0] - lo[0]), smooth=70)
@model('books_stack_b', 'counter', 'decor', '--tex 1024', tags=['books', 'ceramic', 'light'])
def _(m): y = books_stack(m, 0, 0, 0, 3, LIGHT, 7, cover=0); vessel(m, curve_prof([(.030, 0), (.046, .02), (.050, .042), (.044, .06), (.046, .066)], 4), 'ceramic_ink', (.02, y, 0), 28)
@model('books_row_60', 'counter', 'decor', '--tex 1024', tags=['books', 'row'])
def _(m): books_row(m, -.30, .30, 0, .10, .20, .29, ALL, lean=True); m.box(.297, .30, 0, .13, -.06, .06, BLK, .0008); m.box(.24, .2972, 0, .0015, -.06, .06, BLK, .0004); m.box(-.303, -.30, 0, .13, -.06, .06, BLK, .0008)
mat('magazine', 'a8a294', .35, tex='mags.png')
@model('magazines', 'counter', 'decor', '--tex 1024', tags=['magazines'])
def _(m):
    y = 0
    for i, (dx, dz, a, k) in enumerate(((-.05, .01, 14, 2), (.045, -.012, -9, 1), (-.004, .006, 4, 0))):
        w, h, t = .215, .280, .0055; u0, v0 = (k % 2) * .5, .5 - (k // 2) * .5; bow = lambda x, z: .0045 * smoothstep(.0, 1, (x + w / 2) / w) ** 2 * (1 if i == 2 else .4); f = grid(lambda u, v: ((u - .5) * w, y + t + bow((u - .5) * w, 0), (.5 - v) * h), 8, 1, lambda u, v: (u0 + .004 + .492 * u, v0 + .004 + .492 * v)).flip(); f = f if newell(f.V[list(f.F[0])])[1] > 0 else f.flip(); m.add(f, 'magazine', at=(dx, 0, dz), rot=(0, a, 0), smooth=70)
        S = []; 
        for z in (h / 2, -h / 2): g = grid(lambda u, v: ((u - .5) * w, y + (t + bow((u - .5) * w, 0)) * v, z), 8, 1); g = g if newell(g.V[list(g.F[0])])[2] * z > 0 else g.flip(); m.add(g, 'white', at=(dx, 0, dz), rot=(0, a, 0), smooth=0)
        for x in (w / 2, -w / 2): e = Part([(x, y, h / 2), (x, y, -h / 2), (x, y + t + bow(x, 0), -h / 2), (x, y + t + bow(x, 0), h / 2)], [(0, 1, 2, 3)], [[(0, 0)] * 4]); e = e if newell(e.V)[0] * x > 0 else e.flip(); m.add(e, 'white', at=(dx, 0, dz), rot=(0, a, 0), smooth=0)
        y += t + .0006
def cup(m, x, y, z, mt, yaw=0, r=.040, h=.085, handle=True, fill='brown'):
    with m.at(x, y, z, 0, yaw, 0):
        vessel(m, [(r * .80, 0), (r * .96, h * .25), (r, h * .7), (r, h)], mt, n=28, wall=.0032, r=.006); m.add(lathe([(r - .0035, h * .78), (0, h * .78)], 24).flip(), fill, smooth=0)
        if handle: m.add(tube(catmull([(r - .002, h * .80, 0), (r + .020, h * .78, 0), (r + .026, h * .50, 0), (r + .012, h * .24, 0), (r - .003, h * .22, 0)], 4), .0042, 7), mt)
from lighting import candle
@model('tray_set', 'counter', 'decor', tags=['tray', 'cups', 'candle'], top=.012)
def _(m):
    R = .185; m.add(staves(lathe([(0, 0), (R - .006, 0), (R, .005), (R, .026), (R - .003, .029), (R - .009, .028), (R - .012, .012), (0, .012)], 56, 'box'), 'z', [-.07, .06], 'x'), WAL, smooth=40); cup(m, -.075, .012, .055, 'ceramic_cream', 200); cup(m, .045, .012, .098, 'ceramic_sage', -20)
    vessel(m, [(.036, 0), (.040, .006), (.040, .058), (.040, .062)], 'ceramic_ink', (.098, .012, -.030), 28, .003, .004); candle(m, .098, .015, -.030, .0365, .050); vessel(m, curve_prof([(.032, 0), (.048, .03), (.050, .07), (.030, .115), (.022, .135), (.026, .15)], 4), 'lib_ceramic_white', (-.045, .012, -.075), 28)
    for i in range(3):
        d = head(i * 120 + 20, 0); S = catmull([(-.045, .08, -.075), tuple(np.array([-.045, .165, -.075]) + d * .012), tuple(np.array([-.045, .23, -.075]) + d * .045)], 4); m.add(tube(S, .0009, 4), 'stem_green', smooth=70)
        for j in range(6): q, ax = along(S, .5 + .49 * j / 5); place_leaf(m, leaf(.026, .014, 'ovate', .2, .2, 0, 0, 3, 2), 'forest:cloth', tuple(q), j * 180 + i * 50 + random.uniform(-25, 25), random.uniform(10, 50))
# ---------------------------------------------------------------- baskets
@model('basket_a', 'floor', 'decor', '--tex 512', tags=['basket', 'seagrass'])
def _(m): basket_round(m, .135, .190, .150, .32)
def rolled(m, at, rot, r, L, mt, seed=0, turns=3.2, fringe=None):
    """Rolled blanket: a thick spiral strip."""
    n = int(turns * 22); t = r / turns; A = lambda i, o: (lambda a, q: (q * cos(a), q * sin(a)))(tau * turns * i / n, max(.003, r * i / n + o)); e = lambda i: .46 * t * min(1, .06 + (n - i) / 9); out = [A(i, e(i) - (.46 * t - e(i)) * .9) for i in range(n + 1)]; inn = [A(i, -t * .46) for i in range(n + 1)]; V, F = [], []
    for y in (0, L):
        for ring in (out, inn): V += [(a, y + .004 * N(a * 30, b * 30, seed) , b) for a, b in ring]
    k = n + 1
    for i in range(n): F += [(i, i + 2 * k, i + 1 + 2 * k, i + 1), (i + k, i + 1 + k, i + 1 + 3 * k, i + 3 * k), (i + 2 * k, i + 3 * k, i + 1 + 3 * k, i + 1 + 2 * k)]
    F.append((n, n + 2 * k, n + 3 * k, n + k)); m.add(Part(V, F).uvbox('y'), mt, at=at, rot=rot, smooth=60)
@model('basket_blankets', 'floor', 'decor', '--tex 512 --proxy 500', tags=['basket', 'blankets', 'throw'], tints={'a': '#d8cbb4', 'b': '#8c6f58'})
def _(m):
    r1, h = .185, .36; basket_round(m, .165, .225, r1, h); rolled(m, (-.065, .10, -.060), (-7, 20, 6), .078, .42, 'lib_knit@b', 1); rolled(m, (.080, .10, -.055), (-6, -40, -8), .070, .38, 'lib_rug_wool@a', 2, 3.)
    w = .30; r = random   # throw folded over the front rim
    def dr(u, v):
        s = (v - .5) * w * (1 + .16 * u); l = .66 * u; fold = .012 * sin(v * 17 + 1.5 * sin(u * 3)) * smoothstep(.15, .6, u) + .006 * N(v * 6, u * 4, 3)
        if l < .16: y, z = h - .10 + l * .75, .060 + l * .55
        elif l < .24: a = (l - .16) / .08 * pi * .80; y, z = h + .020 + .030 * sin(a), r1 - .037 + .030 * (1 - cos(a)) ; 
        else: y, z = h + .030 - (l - .24), r1 + .020 + .030 * sin(min(1, (l - .24) / .26) * pi / 2 * 1.2)
        ang = s / (r1 + .02); return ((z + fold) * sin(ang), y - .012 * N(v * 5, 2, 1) * u, (z + fold) * cos(ang))
    m.add(grid(dr, 30, 22, lambda u, v: (v * w, u * .66)), 'lib_knit@a', smooth=80); m.add(grid(lambda u, v: tuple(np.array(dr(u, v)) * np.array([1.03, 1, 1.03]) + np.array([0, .004, 0])), 30, 22, lambda u, v: (v * w, u * .66)).flip(), 'lib_knit@a', smooth=80)
    for i in range(34): v = (i + .5) / 34; q = np.array(dr(1, v)) * np.array([1.015, 1, 1.015]); m.add(tube([tuple(q + np.array([0, .004, 0])), tuple(q + np.array([r.uniform(-.004, .004), -.022, r.uniform(-.001, .004)])), tuple(q + np.array([r.uniform(-.008, .008), -.045 + r.uniform(-.005, .005), r.uniform(0, .004)]))], [.0022, .0018, .0024], 4), 'lib_knit@a', smooth=60)
# ---------------------------------------------------------------- on the wall
@model('clock_wall', 'wall', 'decor', tags=['clock', 'oak'], mount=1.65)
def _(m):
    R = .16; f = lambda p: p.rot(90, 0, 0); C = (0, R, 0); m.add(f(staves(lathe([(0, 0), (R - .003, 0), (R, .004), (R, .030), (R - .003, .034), (R - .012, .034), (R - .014, .030), (R - .014, .022)], 64, 'box'), 'z', [-.06, .05], 'x')), OAK, at=C, smooth=40); m.add(f(lathe([(R - .0135, .022), (0, .022)], 48).flip()), 'white', at=C, smooth=0)
    for i in range(60):
        a = rad(6 * i); big = i % 5 == 0; l, w = (.020, .0036) if big else (.007, .0012); q = R - .022 - l / 2; m.add(rbox(w, l, .0012, .0002), 'black', at=(q * sin(a), R + q * cos(a), .0227), rot=(0, 0, -6 * i), smooth=0)
    for ang, l, w, z in ((304, .078, .0065, .0250), (54, .115, .0048, .0268)): m.add(prism([(-w / 2, -.018), (w / 2, -.018), (w * .32, l), (-w * .32, l)], .0012, .0003, 'z', 'y'), 'black', at=(0, R, z), rot=(0, 0, -ang), smooth=0)
    m.add(prism([(-.0008, -.026), (.0008, -.026), (.0005, .122), (-.0005, .122)], .0008, .0001, 'z', 'y'), 'rust', at=(0, R, .0285), rot=(0, 0, -205), smooth=0); m.add(f(cyl(.0055, .0075, 16, .001)), 'black', at=(0, R, .0222))
def arch(w, h, n=20): r = w / 2; return [(-r, 0), (r, 0)] + [(r * cos(t), h - r + r * sin(t)) for t in np.linspace(0, pi, n)]
def ring_frame(m, out, fw, d, mt, at=(0, 0, 0), rot=None):
    """Frame of even width around any outline (counter-clockwise, xy), depth d."""
    b = .0012; R = [(0, 0), (0, d - b), (b, d), (fw - b, d), (fw, d - b), (fw, .002)]; n = len(out); L = [offset2(out, i) if i else [np.array(p) for p in out] for i, _ in R]; V = [(p[0], p[1], z) for q, (_, z) in zip(L, R) for p in q]; F = [(a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j) for a in range(len(R) - 1) for j in range(n)]; m.add(Part(V, F).uvbox('y'), mt, at=at, rot=rot, smooth=35)
@model('mirror_arch', 'wall', 'decor', '--proxy 80', tags=['mirror', 'arched', 'brass'], mount=1.05)
def _(m): o = arch(.60, .95); ring_frame(m, o, .010, .022, 'lib_brass'); i = offset2(o, .009); m.add(Part([(p[0], p[1], .012) for p in i], [tuple(range(len(i)))], [[(p[0], p[1]) for p in i]]), 'mirror_silver', smooth=0); m.add(Part([(p[0], p[1], .001) for p in i], [tuple(range(len(i)))[::-1]], [[(0, 0)] * len(i)]), 'black_matte', smooth=0)
@model('mirror_full', 'floor', 'decor', '--proxy 80', tags=['mirror', 'leaning', 'oak'], lean=7)
def _(m):
    with m.at(0, 0, 0, -7, 0, 0):
        w, h = .64, 1.78; m.add(frame(w, h, [(0, 0), (0, .028), (.003, .031), (.027, .031), (.030, .028), (.030, .006)]), OAK, smooth=30); m.add(quad(w - .056, h - .056), 'mirror_silver', at=(0, .028, .018)); m.add(quad(w - .01, h - .01).rot(0, 180, 0), 'black_matte', at=(0, .005, .002))
# ---------------------------------------------------------------- hobbies
@model('guitar', 'floor', 'decor', '--proxy 300', tags=['guitar', 'music', 'stand'])
def _(m):
    TOP, SIDE = 'lib_plywood_birch', WAL; hw = [(0, 0), (.020, .085), (.070, .160), (.140, .186), (.205, .170), (.275, .128), (.325, .122), (.385, .138), (.430, .140), (.465, .110), (.484, .050), (.488, 0)]; H = catmull([(b, a, 0) for a, b in hw], 5); out = [(x, y) for x, y, _z in H if x > .001] ; out = [(0, 0)] + out + [(0, .488)] + [(-x, y) for x, y in out[::-1]]
    with m.at(0, .19, .05, -13, 0, 0):
        m.add(prism(out, .092, .003, 'z', 'y'), SIDE, at=(0, 0, 0), smooth=40); m.add(prism(offset2([(a, b) for a, b in out], .0005), .0035, .001, 'z', 'y'), TOP, at=(0, 0, .0922), smooth=40); z = .0958; c = .330
        m.add(prism(ellipse(.052, .052, 36), .0004, .0001, 'z'), 'black_matte', at=(0, c, z), smooth=0); m.add(tube(arc_pts((0, c, z + .0002), .058, 0, 360, 36, 'xy')[:-1], .0035, 4, closed=True, flat=1.), WAL, smooth=60); m.box(-.075, .075, .118, .142, z, z + .008, 'wood_dark', .002); m.box(-.036, .036, .132, .135, z + .006, z + .012, 'cream', .0008)
        m.box(-.026, .026, .372, .860, z - .002, z + .0045, 'black_matte', .001); m.add(prism([(-.026, .47), (.026, .47), (.0235, .862), (-.0235, .862)], .022, .006, 'z', 'y'), WAL, at=(0, 0, z - .024)); m.box(-.028, .028, .440, .492, .012, z - .006, WAL, .004, 'z')
        for i in range(1, 19): y = .860 - .650 * (1 - 2 ** (-i / 12)); m.box(-.0252, .0252, y - .0007, y + .0007, z + .004, z + .0058, 'grey', .0002)
        with m.at(0, .860, z - .012, -12, 0, 0): m.add(prism([(-.024, 0), (.024, 0), (.036, .035), (.036, .165), (.012, .180), (-.012, .180), (-.036, .165), (-.036, .035)], .015, .002, 'z', 'y'), WAL, at=(0, 0, -.004)); [(m.add(cyl(.0035, .016, 10, .0005).rot(90, 0, 0), 'lib_brass', at=(s * .020, y, .010)), m.add(tube([(s * .034, y, .003), (s * .050, y, .003)], .0025, 6), 'lib_brass'), m.add(rbox(.012, .018, .006, .002), 'cream', at=(s * .056, y, .003))) for s in (-1, 1) for y in (.055, .095, .135)]
        m.box(-.024, .024, .858, .862, z, z + .008, 'cream', .0005)
        for i in range(6): x = -.0175 + .007 * i; m.add(tube([(x * 1.35, .1335, z + .0115), (x, .861, z + .0075)], .00045 + .0001 * (5 - i), 4), 'grey', smooth=0)
    P = lambda s: catmull([(s * .16, .006, .20), (s * .13, .10, .12), (s * .10, .20, .035), (s * .05, .34, -.05), (s * .02, .55, -.075)], 5); [m.add(tube(P(s), .0075, 9), BLK) for s in (-1, 1)]; m.add(tube([(0, .53, -.078), (0, .30, -.12), (0, .006, -.21)], .0075, 9), BLK); m.add(tube([(-.095, .205, .03), (.095, .205, .03)], .006, 8), BLK)
    for s in (-1, 1): m.add(tube([(s * .085, .196, .02), (s * .085, .176, .10), (s * .085, .168, .160), (s * .085, .205, .176)], .0075, 9), 'lib_rubber_black')
@model('easel_or_telescope', 'floor', 'decor', '--proxy 300', tags=['telescope', 'brass', 'tripod'])
def _(m):
    y = 1.18
    for i in range(3):
        a = rad(90 + 120 * i); c, s = cos(a), sin(a); px, pz = -s, c; top, foot = np.array([.045 * c, y - .035, .045 * s]), np.array([.40 * c, .012, .40 * s]); mid = top * .45 + foot * .55
        for g in (-1, 1): o = np.array([px, 0, pz]) * g * .020; m.bar(tuple(top + o), tuple(mid + o * .8), .012, .022, WAL, .002, (c, .0, s))
        m.bar(tuple(top * .62 + foot * .38), tuple(foot), .022, .020, WAL, .002, (c, 0, s)); m.add(rbox(.056, .034, .030, .004), 'lib_brass', at=tuple(mid), rot=(0, 90 - math.degrees(a), 0)); m.add(lathe([(0, 0), (.004, .002), (.011, .018), (.011, .034), (0, .036)], 12), 'lib_rubber_black', at=(foot[0], 0, foot[2])); m.bar((0, .62, 0), tuple(np.array([.245 * c, .60, .245 * s])), .010, .004, 'lib_brass', .001, (0, 1, 0))
    m.add(lathe([(0, y - .06), (.050, y - .06), (.056, y - .054), (.056, y - .024), (.050, y - .018), (.022, y - .012), (.020, y + .045), (.028, y + .050), (0, y + .055)], 32), 'lib_brass', smooth=45); m.box(-.034, -.024, y + .03, y + .12, -.018, .018, 'lib_brass', .003); m.box(.024, .034, y + .03, y + .12, -.018, .018, 'lib_brass', .003); m.box(-.03, .03, y + .030, y + .045, -.018, .018, 'lib_brass', .003)
    with m.at(0, y + .115, 0, 0, 24, 0):
        with m.at(0, 0, 0, 62, 0, 0): m.add(lathe([(0, -.34), (.014, -.34), (.016, -.336), (.016, -.300), (.013, -.296), (.013, -.255), (.019, -.250), (.019, -.235), (.0155, -.230), (.0155, -.165), (.030, -.150), (.034, -.145), (.034, -.125)], 28), 'lib_brass', smooth=40); m.add(lathe([(.031, -.130), (.0315, .300)], 32), 'lib_enamel@a', smooth=40); m.add(lathe([(.031, .295), (.0365, .297), (.0375, .302), (.0375, .400), (.0360, .403), (.0335, .400), (.0335, .350), (0, .350)], 32), 'lib_brass', smooth=40); m.add(lathe([(.0322, -.02), (.0365, -.018), (.0365, .038), (.0322, .040)], 32), 'lib_brass', smooth=40); m.add(tube([(0, .02, -.052), (0, -.13, -.052)], .0085, 12), 'lib_brass'); [m.add(tube([(0, q, -.052), (0, q, -.03)], .004, 6), 'lib_brass') for q in (0, -.10)]
def poly_sm(pts, n=5): return [(x, y) for x, y, _z in catmull([(a, b, 0) for a, b in pts], n, True)]
ANIMALS = dict(
    elephant=[(.02, 0), (.055, 0), (.058, .035), (.075, .045), (.095, .042), (.098, 0), (.133, 0), (.136, .05), (.148, .072), (.158, .060), (.160, .030), (.170, .018), (.182, .022), (.178, .036), (.180, .065), (.186, .095), (.176, .122), (.150, .135), (.128, .126), (.090, .134), (.040, .126), (.014, .098), (.010, .055), (.016, .03)],
    bear=[(.012, 0), (.046, 0), (.048, .028), (.070, .036), (.098, .034), (.102, 0), (.134, 0), (.134, .040), (.148, .056), (.172, .054), (.180, .066), (.168, .082), (.156, .096), (.150, .108), (.140, .102), (.118, .098), (.070, .108), (.026, .096), (.006, .066), (.006, .03)],
    giraffe=[(.010, 0), (.026, 0), (.030, .060), (.048, .070), (.066, .064), (.070, 0), (.086, 0), (.088, .085), (.104, .150), (.112, .186), (.140, .188), (.143, .200), (.122, .212), (.112, .226), (.104, .212), (.092, .196), (.074, .130), (.050, .106), (.018, .100), (.006, .078), (.008, .035)])
@model('toy_animals', 'counter', 'decor', '--proxy 200', tags=['toys', 'wooden animals', 'child'])
def _(m):
    for k, x, z, a, mt, d, s in (('elephant', -.20, -.01, 12, WAL, .034, 1.), ('giraffe', .0, -.03, -10, OAK, .026, 1.), ('bear', .115, .03, 24, 'lib_plywood_birch', .030, .72)):
        P = [(p * s, q * s) for p, q in poly_sm(ANIMALS[k], 4)]; cx = sum(p for p, _q in P) / len(P); m.add(prism([(p - cx, q) for p, q in P], d, .005, 'z', 'x', seg=2), mt, at=(x + .04, 0, z - d / 2), rot=(0, a, 0), smooth=45)
def teddy(m, x, y, z, k=1., mt='lib_boucle@a', yaw=0, tilt=0):
    with m.at(x, y, z, tilt, yaw, 0, k):
        ball(m, 0, .085, 0, .080, mt, 1, 1.05, .85, 20); ball(m, 0, .205, .010, .062, mt, 1.05, .95, .92, 20); [ball(m, s * .048, .252, 0, .022, mt, 1, 1, .6, 12) for s in (-1, 1)]; ball(m, 0, .190, .060, .026, 'cream', 1.1, .85, .8, 14); ball(m, 0, .202, .081, .008, 'black', 1.3, .9, .7, 8); [ball(m, s * .024, .222, .060, .0055, 'black', n=8) for s in (-1, 1)]
        [(ball(m, s * .088, .125, .025, .030, mt, .85, 1.7, .85, 12, (25, 0, s * 38)), ball(m, s * .060, .030, .075, .036, mt, .9, .9, 1.6, 12, (0, s * 18, 0))) for s in (-1, 1)]
@model('toys_box', 'floor', 'decor', '--tex 256 --proxy 400', tags=['toys', 'teddy', 'child', 'box'], tints={'a': '#a9855c'})
def _(m):
    W, H, D, t = .52, .30, .34, .014; O = OAK
    for z in (-D / 2, D / 2 - t): [m.box(-W / 2, W / 2, y, y + .094, z, z + t, O, .002, 'x') for y in (.012, .110, .206)]
    for x in (-W / 2, W / 2 - t): [m.box(x, x + t, y, y + .094, -D / 2 + t, D / 2 - t, O, .002, 'z') for y in (.012, .110, .206)]
    m.box(-W / 2 + t, W / 2 - t, .012, .024, -D / 2 + t, D / 2 - t, O, .001, 'x'); [m.box(a * (W / 2 - t - .012) - .012, a * (W / 2 - t - .012) + .012, 0, H, b * (D / 2 - t - .012) - .012, b * (D / 2 - t - .012) + .012, O, .002, 'y') for a in (-1, 1) for b in (-1, 1)]; [m.add(tube(catmull([(s * (W / 2 + .002), .255, -.06), (s * (W / 2 + .016), .225, -.035), (s * (W / 2 + .022), .212, 0), (s * (W / 2 + .016), .225, .035), (s * (W / 2 + .002), .255, .06)], 4), .006, 7), 'straw') for s in (-1, 1)]
    teddy(m, -.13, .20, -.02, 1.05, yaw=12, tilt=-10); ball(m, .055, .275, .055, .085, 'sky', n=24); m.add(tube(arc_pts((.055, .275, .055), .0855, 0, 360, 30, 'xy')[:-1], .004, 4, closed=True), 'white'); r = random.Random(3)
    for x, y, z, s, c in ((.18, .235, .07, .048, 'ochre'), (.175, .24, -.06, .052, 'rust'), (.125, .285, -.075, .045, 'teal'), (.20, .285, .0, .044, 'cream'), (.02, .24, -.09, .050, 'blush'), (-.02, .235, .11, .046, 'forest')): m.add(rbox(s, s, s, .004), c, at=(x, y, z), rot=(r.uniform(-30, 30), r.uniform(0, 90), r.uniform(-30, 30)))
    m.add(rbox(.040, .040, .040, .004), 'ochre', at=(.31, .020, .11), rot=(0, 25, 0))
mat('globe_map', '7d8a78', .4, tex='globe.png')
@model('globe', 'counter', 'decor', '--tex 1024', tags=['globe', 'brass', 'walnut'])
def _(m):
    R = .125; y = .245; m.add(lathe([(0, 0), (.080, 0), (.084, .004), (.082, .014), (.060, .020), (.030, .026), (.018, .040), (.012, .060), (0, .060)], 40), WAL, smooth=45)
    with m.at(0, y, 0, 0, 0, -23.4):
        m.add(grid(lambda u, v: (R * cos(pi * (v - .5)) * sin(tau * u), R * sin(pi * (v - .5)), R * cos(pi * (v - .5)) * cos(tau * u)), 40, 20, lambda u, v: ((u + .22), v), closed_u=False), 'globe_map', smooth=80); [m.add(cyl(.006, .012, 12, .001), 'lib_brass', at=(0, s * R - (.0 if s > 0 else .012), 0)) for s in (-1, 1)]
        q = arc_pts((0, 0, 0), R + .011, -92, 92, 30, 'xy'); m.add(tube(q, .0045, 8, flat=1.0, up=(0, 0, 1)), 'lib_brass')
    m.add(tube([(0, .055, 0), (.0, .078, 0), (.034, .108, 0), (.052, .122, 0)], .0055, 9), 'lib_brass')
mat('vinyl', '1b1a1a', .28, tex='vinyl.png')
@model('record_player', 'counter', 'electronics', '--tex 512 --proxy 200', tags=['record player', 'music', 'walnut'])
def _(m):
    W, D = .44, .34; m.box(-W / 2, W / 2, .012, .092, -D / 2, D / 2, WAL, .003, 'x'); m.box(-W / 2 + .004, W / 2 - .004, .092, .096, -D / 2 + .004, D / 2 - .004, 'charcoal', .001); [m.add(cyl(.019, .013, 18, .002), 'lib_rubber_black', at=(a * .18, 0, b * .13)) for a in (-1, 1) for b in (-1, 1)]; x, z = -.055, .0
    m.add(cyl(.150, .014, 56, .002), 'lib_steel_brushed', at=(x, .097, z)); m.add(cyl(.147, .002, 48, .0005), 'black_matte', at=(x, .111, z)); d = lathe([(.150, .1142), (0, .1142)], 56).flip(); d.UV = [[(.5 + d.V[i][0] / .302, .5 + d.V[i][2] / .302) for i in f] for f in d.F]; m.add(d, 'vinyl', at=(x, 0, z), smooth=0); m.add(lathe([(.150, .1130), (.1505, .1136), (.150, .1142)], 56), 'black', at=(x, 0, z)); m.add(cyl(.0035, .012, 10, .001), 'lib_steel_brushed', at=(x, .114, z))
    px, pz = .165, -.105; m.add(cyl(.026, .012, 28, .002), 'lib_steel_brushed', at=(px, .096, pz)); m.add(cyl(.012, .038, 20, .002), 'lib_steel_brushed', at=(px, .106, pz)); m.add(tube([(px + .004, .137, pz - .045), (px, .137, pz), (px - .010, .135, .06), (px - .045, .124, .118)], .0042, 9), 'lib_steel_brushed'); m.add(cyl(.013, .026, 18, .002).rot(90, 0, 0), 'black', at=(px + .006, .137, pz - .062)); m.add(rbox(.017, .009, .030, .002), 'black', at=(px - .053, .121, .130), rot=(0, -40, 0)); m.add(cyl(.013, .012, 20, .002), 'lib_steel_brushed', at=(.185, .096, .135)); m.box(.150, .160, .096, .099, .125, .145, 'grey', .001)
    with m.at(0, .098, -D / 2 + .006, -62, 0, 0):   # open dust cover
        w, h, d = W - .004, .055, D - .01; t = .003
        for a in ((-w / 2, w / 2, h - t, h, 0, d), (-w / 2, -w / 2 + t, 0, h - t, 0, d), (w / 2 - t, w / 2, 0, h - t, 0, d), (-w / 2 + t, w / 2 - t, 0, h - t, d - t, d), (-w / 2 + t, w / 2 - t, 0, h - t, 0, t)): m.box(*a, 'glass_clear', .0006)
@model('speaker_pair', 'counter', 'electronics', '--proxy 200', tags=['speakers', 'walnut', 'music'])
def _(m):
    f = lambda p: p.rot(90, 0, 0)
    for s in (-1, 1):
        with m.at(s * .345, 0, 0, 0, -s * 6, 0):
            w, h, d = .175, .295, .215; m.box(-w / 2, w / 2, .008, h, -d / 2, d / 2 - .012, WAL, .003, 'y'); m.box(-w / 2 + .002, w / 2 - .002, .010, h - .002, d / 2 - .012, d / 2, 'charcoal', .004, 'y'); [m.add(cyl(.010, .009, 12, .002), 'lib_rubber_black', at=(a * .065, 0, b * .08)) for a in (-1, 1) for b in (-1, 1)]; z = d / 2
            m.add(f(lathe([(.068, 0), (.067, .003), (.062, .004), (.059, .002), (.054, .0045), (.049, .001), (.020, -.004 + .008), (.019, .010), (.010, .014), (0, .015)][::1], 40)), 'black', at=(0, .108, z - .001), smooth=35); m.add(f(tube(arc_pts((0, .003, 0), .0655, 0, 360, 40, 'xz')[:-1], .0022, 6, closed=True)), 'grey', at=(0, .108, z), smooth=60); m.add(f(lathe([(.036, 0), (.035, .002), (.026, .0005), (.014, .0015), (.0125, .005), (.007, .009), (0, .010)], 30)), 'black', at=(0, .225, z - .0005), smooth=35); m.box(-.022, .022, .020, .0225, z - .0005, z + .0008, 'grey', .0003)
mat('screen_laptop', '8b8a92', .18, tex='wallpaper.png', emit='ffffff', power=.8, emit_tex='wallpaper.png')
def laptop(m, w=.312, d=.221, open_=112, AL='lib_steel_brushed'):
    m.add(prism(rrect(w, d, .010, 4), .0125, .0025), AL); m.box(-w * .43, w * .43, .0121, .0128, -d * .40, d * .08, 'black_matte', .0003); m.add(rbox(.108, .0004, .068, .0001), 'grey', at=(0, .0127, d * .31), smooth=0); kw, kh, rows = w * .86 / 14.5, d * .47 / 6, 5
    for r in range(6):
        z = -d * .40 + kh * (r + .55); xs = [(-7 + c + .5, .88) for c in range(14)] if r < 5 else [(-6.5, .88), (-5.5, .88), (-4.4, 1.1), (-3.2, 1.1), (.0, 5.0), (3.2, 1.1), (4.4, 1.1), (5.5, .88), (6.5, .88)]
        for cx, s in xs: a, b, y = kw * s / 2, kh * (.40 if r else .28), .0141; x = cx * kw; V = [(x - a, .0128, z - b), (x + a, .0128, z - b), (x + a, .0128, z + b), (x - a, .0128, z + b), (x - a * .93, y, z - b * .92), (x + a * .93, y, z - b * .92), (x + a * .93, y, z + b * .92), (x - a * .93, y, z + b * .92)]; m.add(Part(V, [(4, 7, 6, 5), (3, 2, 6, 7), (2, 1, 5, 6), (0, 3, 7, 4)], [[(0, 0)] * 4] * 4), 'charcoal', smooth=0)
    with m.at(0, .012, -d / 2 + .004, -(open_ - 90), 0, 0): m.add(prism(rrect(w, d - .004, .010, 4), .005, .0015, 'z'), AL, at=(0, (d - .004) / 2 + .002, -.005)); m.add(quad(w - .006, d - .012, False), 'black', at=(0, .006, .0003)); m.add(quad(w - .018, d - .032), 'screen_laptop', at=(0, .018, .0008)); m.add(tube([(-w * .36, .001, -.001), (w * .36, .001, -.001)], .0042, 8), 'charcoal')
@model('laptop', 'counter', 'electronics', '--tex 512 --proxy 120', tags=['laptop'])
def _(m): laptop(m)
@model('desk_setup', 'counter', 'electronics', '--tex 512 --proxy 300', tags=['desk', 'monitor', 'keyboard', 'lamp'], tints={'a': '#2b2d2c'})
def _(m):   # place it at the back of a desk 0.5 m deep or more
    w, h = .615, .358
    with m.at(0, 0, -.06): m.add(prism(rrect(.24, .19, .02, 4), .008, .002), 'charcoal'); m.box(-.025, .025, .006, .27, -.062, -.050, 'charcoal', .003); m.add(prism(rrect(w, h, .006, 2), .022, .004, 'z'), 'charcoal', at=(0, .125 + h / 2, -.034)); m.add(quad(w - .012, h - .022), 'screen_laptop', at=(0, .125 + .016, -.0115)); m.box(-.06, .06, .20, .32, -.052, -.034, 'charcoal', .004)
    m.add(prism(rrect(.42, .125, .010, 3), .013, .003), 'white', at=(-.02, 0, .165)); r_ = random
    for r in range(5):
        for c in range(15): s = .92; x = -.02 - .1995 + .0285 * c * .985 / 1 * .96 + .0; z = .165 - .046 + .0225 * r; V = [(x, .013, z), (x + .023, .013, z), (x + .023, .013, z + .018), (x, .013, z + .018), (x + .0015, .0175, z + .0012), (x + .0215, .0175, z + .0012), (x + .0215, .0175, z + .0165), (x + .0015, .0175, z + .0165)]; m.add(Part(V, [(4, 7, 6, 5), (3, 2, 6, 7), (2, 1, 5, 6), (0, 3, 7, 4)], [[(0, 0)] * 4] * 4), 'stone', smooth=0)
    m.add(lathe([(sin(t) if t < pi / 2 else 1, max(0, cos(t))) for t in np.linspace(0, pi / 2, 6)][::-1], 18).scale(.031, .030, .054).warp(lambda a, b, c: (a, b * (1 - .25 * c / .054), c)), 'white', at=(.265, 0, .165), smooth=80)
    with m.at(-.46, 0, -.02): m.add(lathe([(0, 0), (.072, 0), (.075, .003), (.075, .014), (.070, .017), (0, .017)], 36), M_A); q = [(0, .015, 0), (-.045, .235, -.02), (.060, .425, .0)]; m.add(tube(q[:2], .0052, 10), M_A); m.add(tube(q[1:], .0052, 10), M_A); [m.add(cyl(.012, .022, 16, .002).rot(90, 0, 0), 'lib_brass', at=(p[0], p[1], p[2] - .011)) for p in (q[1], q[2])]
    with m.at(-.46 + .072, .425, -.02, -24, 0, 24): m.add(lathe([(.062, -.095), (.063, -.093), (.052, -.050), (.026, -.012), (.016, -.004), (.016, .016), (0, .018)], 32), M_A, smooth=50); m.add(lathe([(0, -.010), (.024, -.015), (.0505, -.051), (.0612, -.095)], 32), 'white', smooth=60); ball(m, 0, -.052, 0, .022, 'emit_bulb', n=14); m.light((0, -.075, 0), 420, 2900, 'spot', (0, -1, 0), 100)
    with m.at(.40, 0, .10, 0, -14, 0): m.box(-.074, .074, 0, .012, -.105, .105, 'tan', .002); m.box(-.071, .073, .002, .010, -.103, .1055, 'cream', .0005); m.add(tube([(.02, .0165, -.07), (.035, .0165, .06)], .0042, 7), 'black')
    vessel(m, [(.034, 0), (.036, .004), (.036, .094), (.036, .096)], 'ceramic_sage', (.40, 0, -.07), 26, .004, .003); [m.add(tube([(.40 + .018 * cos(a), .008, -.07 + .018 * sin(a)), (.40 + .034 * cos(a + .3), .16 + .012 * k, -.07 + .034 * sin(a + .3))], .0035, 6), c) for k, (a, c) in enumerate(((0.3, 'ochre'), (1.8, 'black'), (3.1, 'rust'), (4.4, 'wood_light'), (5.4, 'navy')))]
from lighting import M_A
# ---------------------------------------------------------------- bags, boots, umbrellas, the dog's bed
@model('backpack', 'floor', 'decor', '--proxy 300', tags=['backpack', 'bag'], tints={'a': '#6d7258'})
def _(m):
    C = 'lib_cotton@a'; m.add(cushion(.30, .43, .16, .065, 14, .012, .006, 3).warp(lambda a, b, c: (a * (1 - .10 * (b / .43) ** 2), b, c * (1 - .25 * (b / .43) ** 2) + .012 * (b / .43))), C, smooth=80); m.add(cushion(.235, .20, .07, .030, 10, .012, .005, 8), C, at=(0, .035, .088), smooth=80); m.add(cushion(.30, .15, .165, .055, 10, .010, .005, 12).warp(lambda a, b, c: (a * .94, b, c * .92)), C, at=(0, .305, .012), smooth=80)
    for s in (-1, 1): m.add(tube(catmull([(s * .075, .41, .085), (s * .075, .33, .104), (s * .075, .24, .130), (s * .075, .175, .131)], 4), .011, 6, flat=.18, up=(0, 0, 1)), 'tan'); m.add(rbox(.030, .022, .006, .001), 'lib_brass', at=(s * .075, .205, .131), rot=(-4, 0, 0)); m.add(tube(catmull([(s * .055, .40, -.066), (s * .095, .37, -.105), (s * .105, .24, -.120), (s * .100, .10, -.105), (s * .115, .03, -.066)], 5), .022, 8, flat=.30, up=(0, 0, 1)), C, smooth=75)
    m.add(tube(catmull([(-.045, .432, -.045), (-.036, .470, -.046), (.036, .470, -.046), (.045, .432, -.045)], 5), .008, 8, flat=.6), 'tan'); m.add(tube([(-.10, .195, .118), (.10, .195, .118)], .0022, 5), 'lib_brass'); m.add(rbox(.050, .034, .004, .001), 'tan', at=(0, .10, .1285), rot=(0, 0, 0))
@model('boots', 'floor', 'decor', '--tex 512', tags=['boots', 'hall', 'rubber'])
def _(m):
    d = ph('rubber_boots', tris=11000, size=512); ps = list(d.items()); q = [p for _n, p in ps]; al = merge(*q); al.mats = sum((p.mats for p in q), []); lo, hi = al.bounds(); cut = (lo[0] + hi[0]) / 2; keep = [i for i, f in enumerate(al.F) if al.V[list(f)][:, 0].mean() < cut]; used = sorted({v for i in keep for v in al.F[i]}); mp = {v: k for k, v in enumerate(used)}; g = Part(al.V[used], [tuple(mp[v] for v in al.F[i]) for i in keep], [al.UV[i] for i in keep]); g.mats = [al.mats[i] for i in keep]; m.add(g, 'x', smooth=60)
def umbrella(m, x, z, tx, tz, mt, L=.80, yaw=0, hook='wood_dark'):
    with m.at(x, .02, z, tx, yaw, tz):
        k = 8; m.add(grid(lambda u, v: (lambda r: (r * cos(tau * v + u * 1.6), .06 + (L - .24) * u, r * sin(tau * v + u * 1.6)))((.006 + .030 * smoothstep(0, .75, u) * (1 - .45 * smoothstep(.78, 1, u))) * (1 + .22 * cos(tau * v * k))), 12, k * 4, closed_v=True).flip(), mt, smooth=60); m.add(tube([(0, 0, 0), (0, L - .06, 0)], .0042, 7), 'grey'); m.add(tube([(0, .28 + .02, 0), (0, .325, 0)], .031, 14, cap=False), mt); m.add(tube([(0, L - .10, 0), (0, L, 0)] + [(.030 - .030 * cos(t), L + .034 * sin(t), 0) for t in np.linspace(.3, pi * 1.02, 9)], .0088, 10), hook)
@model('umbrella_stand', 'floor', 'decor', '--proxy 200', tags=['umbrella', 'hall', 'steel'], tints={'a': '#30332f'})
def _(m):
    R, H = .105, .48; m.add(lathe([(0, 0), (R, 0), (R + .003, .003), (R + .003, H), (R, H + .003), (R - .001, H), (R - .001, .010), (0, .010)], 44), M_A, smooth=40); m.add(tube(arc_pts((0, H, 0), R + .001, 0, 360, 44, 'xz')[:-1], .0045, 6, closed=True), 'lib_brass'); umbrella(m, -.018, .012, 2, 5, 'navy:cloth', .82, 20); umbrella(m, .022, -.012, -3, -4.5, 'rust:cloth', .78, 130, 'black'); umbrella(m, .004, .022, 4.5, -.5, 'black_matte:cloth', .86, 250)
@model('pet_bed', 'floor', 'decor', '--proxy 300', tags=['dog bed', 'cat bed', 'boucle'], tints={'a': '#cfc4b1', 'b': '#8b8374'})
def _(m):
    A, B = .37, .29; n = 56
    def ring(u, v): a, b = tau * u, tau * v; r = .072 * (1 - .30 * smoothstep(.55, 1., sin(a)) ) ; w = 1 + .05 * sin(a * 14) + .06 * N(cos(a) * 3, sin(a) * 3, b); rr = r * w; cx, cz = (A - .062) * cos(a), (B - .062) * sin(a); return (cx + rr * cos(b) * cos(a), max(.0, r * 1.05 + rr * 1.12 * sin(b)), cz + rr * cos(b) * sin(a))
    m.add(grid(ring, n, 14, lambda u, v: (u * 2.1, v * .45), closed_u=True, closed_v=True).flip(), 'lib_boucle@a', smooth=80)
    def pad(u, v): a = tau * v; r = min(1, u); return ((A - .075) * r * cos(a), .028 + .052 * (1 - r ** 4) - .016 * math.exp(-((r * 1.8) ** 2)) + .005 * N(r * cos(a) * 6, r * sin(a) * 6, 2), (B - .075) * r * sin(a))
    m.add(grid(pad, 9, 36, lambda u, v: (.3 * u * cos(tau * v), .3 * u * sin(tau * v)), closed_v=True).flip(), 'lib_linen@b', smooth=80); m.add(tube([(.06, .083, .05), (.13, .080, .02)], .0085, 8), 'cream'); [ball(m, x, .084, z, .013, 'cream', n=10) for x, z in ((.054, .044), (.052, .060), (.136, .012), (.138, .026))]
