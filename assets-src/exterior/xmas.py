"""Christmas: a small tree in a pot for the porch, one with glass balls for the living room, a wreath for the front door. The bulbs' places go into the sidecar ("bulbs"); the program puts the lights there.
python3 assets-src/exterior/xmas_tex.py draws the sprays first; then assets-src/exterior/build.sh xmas.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plants import *
matdef('leaf_spruce', 'ffffff', .75, tex=os.path.join(GEN, 'spruce.png'), blend='MASK'); matdef('spruce_core', '10190c', .95); matdef('ribbon_red', '7d1418', .62); matdef('berry_red', '9c1a1c', .28); matdef('ball_gold', 'c79a4b', .24, 1.); matdef('ball_red', '8a1a1c', .16); matdef('ball_white', 'dcd6ca', .3); matdef('trunk', '4a3828', .9)
class Sprays:
    """Cards with a needled twig, a little folded along the stem and bent, both faces with the same soft normals (see grass() in plants.py)."""
    def __init__(b, m): b.b = Batch(m, 'leaf_spruce'); b.q = m.r
    def add(b, o, d, up, l, w, out, bend=0., row=None, fold=.25, soft=.65):
        q = b.q; row = q.randrange(3) if row is None else row; d = d.normalized(); s = d.cross(up).normalized(); n = s.cross(d).normalized(); V = []; N = []; UV = []; seg = 3; v0 = 1 - (row + 1) * .333 + .012; v1 = 1 - row * .333 - .012; flip = q.random() < .5
        for i in range(seg + 1):
            t = i / seg; c = o + d * l * t + n * bend * l * t * t
            for k, e in ((-1, w / 2), (0, 0), (1, w / 2)):
                p = c + s * k * e + n * abs(k) * e * fold; V.append(tuple(p)); nn = (out.normalized() * soft + n * (1 - soft) + s * k * .25 + d * .2).normalized(); N.append(nn); v = (v0 + v1) / 2 + (v1 - v0) / 2 * k * (-1 if flip else 1); UV.append((.004 + .992 * t, v))
        F = []
        for i in range(seg):
            for k in range(2): a = i * 3 + k; F.append((a, a + 1, a + 4, a + 3))
        for G in (F, [f[::-1] for f in F]): b.b.add(V, G, [[N[i] for i in f] for f in G], [[UV[i] for i in f] for f in G])
    def done(b): b.b.done()
def crown(m, y0, y1, R, whorls, per, seed=0, lean=.18):
    """Whorls of branches from y0 to y1, radius R at the foot."""
    S = Sprays(m); q = m.r; H = y1 - y0; up = Vec((0, 1, 0)); prof = lambda y: R * max(0, (y1 - y) / H) ** .88 + .012
    m.tube([(0, y0 - .06, 0), (.004, (y0 + y1) / 2, .003), (0, y1 - .05, 0)], .016, 'trunk', seg=7)
    for i in range(whorls):
        t = i / whorls; y = y0 + H * (t ** .93) * .95; r = prof(y); n = max(4, round(per * (1 - .55 * t))); a0 = i * 2.4 + q.random()
        for j in range(n):
            a = a0 + 2 * pi * j / n + q.uniform(-.16, .16); d = Vec((cos(a), 0, sin(a))); el = -.12 + 1.0 * t ** 1.5 + q.uniform(-.1, .1); e = (d * cos(el) + up * sin(el)).normalized(); L = r * q.uniform(.86, 1.08); o = Vec((0, y + q.uniform(-.015, .015), 0)) + d * .01; out = d + up * .55
            S.add(o, e, up, L, L * .42 + .03, out, bend=.12)
            if L > .10:
                sd = e.cross(up).normalized(); S.add(o + e * L * .12, e, (up * .35 + sd * q.choice((-1, 1))).normalized(), L * .88, L * .30 + .025, out, bend=.03)
                for s in (-1, 1):
                    if L > .2: S.add(o + e * L * .42, (e + sd * s * .75 + up * .05).normalized(), up, L * .55, L * .26 + .02, out + sd * s * .3, bend=.08)
                S.add(o + e * L * .60, (e * .9 + up * q.uniform(.1, .5) + sd * q.uniform(-.5, .5)).normalized(), sd, L * .42, L * .2 + .02, out)
    for k in range(5): a = k * 1.257; S.add(Vec((0, y1 - .13, 0)), (up + Vec((cos(a), 0, sin(a))) * .16).normalized(), Vec((-sin(a), 0, cos(a))), .15, .05, Vec((cos(a), .6, sin(a))))
    S.done(); m.lathe([(0, y0 + .02), (R * .34, y0 + .06), (R * .20, y0 + H * .5), (.012, y1 - .14)], 'spruce_core', seg=9); return prof
def lights(m, prof, y0, y1, n, k=.86):
    """A string laid round the tree from the foot to the top, a little irregular."""
    q = m.r; P = []; A = [prof(y0 + (y1 - y0) * i / 200) + .02 for i in range(201)]; tot = sum(A); a = 0.; i = 0; acc = 0.
    for j in range(n):
        want = tot * (j + .5) / n
        while acc + A[i] < want and i < 200: acc += A[i]; i += 1
        y = y0 + (y1 - y0) * i / 200; r = prof(y) * k * q.uniform(.86, 1.10); a += 2.399 + q.uniform(-.25, .25); P.append([round(r * cos(a), 4), round(y + q.uniform(-.02, .02), 4), round(r * sin(a), 4)])
    m.meta['bulbs'] = P
@model
def xmas_tree():
    m = Model('xmas_tree', 'decor', tags=('christmas', 'outdoor', 'tree'), noproxy=True, tex=512); m.lathe([(.0, .004), (.115, .004), (.118, .0), (.150, .250), (.157, .256), (.157, .264), (.150, .268), (.143, .262), (.143, .235), (0, .235)], 'lib_steel_galvanized', seg=28)
    for y in (.07, .19): r = .118 + .032 * y / .25; m.lathe([(r - .002, y - .008), (r + .004, y - .003), (r + .004, y + .003), (r - .002, y + .008)], 'lib_steel_galvanized', seg=28)
    m.lathe([(.143, .236), (.08, .244), (0, .25)], 'soil', seg=18); p = crown(m, .31, 1.46, .385, 15, 10); lights(m, p, .36, 1.38, 105); return m
@model
def xmas_tree_in():
    m = Model('xmas_tree_in', 'decor', tags=('christmas', 'tree'), noproxy=True, tex=512); m.lathe([(0, .004), (.135, .004), (.150, .03), (.165, .13), (.168, .225), (.172, .235), (.165, .242), (.156, .232), (.152, .20), (0, .20)], 'lib_wicker', seg=28); m.lathe([(.153, .200), (.07, .214), (0, .22)], 'lib_linen', seg=16)
    p = crown(m, .29, 1.78, .40, 19, 10); lights(m, p, .34, 1.70, 130, .82); q = m.r; a = .7
    for i in range(34):
        t = (i + .5) / 34; y = .34 + 1.30 * (1 - (1 - t) ** .62); r = p(y) * q.uniform(.90, 1.0); a += 2.399 + q.uniform(-.2, .2); b = q.choice((.021, .025, .028)) * (1 - .25 * t); mt = ('ball_gold', 'ball_red', 'ball_white', 'ball_gold')[i % 4]; x, z = r * cos(a), r * sin(a); m.lathe([(0, y - b)] + [(b * sin(pi * k / 8), y - b * cos(pi * k / 8)) for k in range(1, 8)] + [(.004, y + b), (.004, y + b + .006), (0, y + b + .006)], mt, seg=12, at=(x, 0, z), ang=80)
    V = [(0, 0, .013), (0, 0, -.013)]; F = []   # a star
    for k in range(10): a = pi / 2 + k * pi / 5; r = .062 if k % 2 == 0 else .026; V.append((r * cos(a), r * sin(a), 0))
    for k in range(10): F += [(0, 2 + k, 2 + (k + 1) % 10), (1, 2 + (k + 1) % 10, 2 + k)]
    with m.at(T(0, 1.815, 0)): m.mesh(V, F, 'ball_gold', ang=20)
    return m
def strip(m, pts, w, mat, th=.0012):
    """Ribbon along pts, its width along the second vector given for each point."""
    V = []; F = []; P = [Vec(p) for p, _ in pts]; n = len(P)
    for i, (p, s) in enumerate(pts):
        p = Vec(p); s = Vec(s).normalized(); t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); nn = s.cross(t).normalized(); ww = w(i / (n - 1)) / 2 if callable(w) else w / 2; V += [tuple(p - s * ww + nn * th), tuple(p + s * ww + nn * th), tuple(p + s * ww - nn * th), tuple(p - s * ww - nn * th)]
    for i in range(n - 1): a = 4 * i; b = a + 4; F += [(a, a + 1, b + 1, b), (a + 2, a + 3, b + 3, b + 2), (a + 1, a + 2, b + 2, b + 1), (a + 3, a, b, b + 3)]
    m.mesh(V, F, mat, ang=60)
@model
def xmas_wreath():
    m = Model('xmas_wreath', 'decor', anchor='wall', tags=('christmas', 'wreath'), noproxy=True, tex=512); q = m.r; S = Sprays(m); R = .175; cy = .26; c = lambda a, r=R, z=.045: Vec((r * cos(a), cy + r * sin(a), z))
    for i in range(96):
        a = 2 * pi * i / 96 + q.uniform(-.03, .03); tg = Vec((-sin(a), cos(a), 0)); ra = Vec((cos(a), sin(a), 0)); f = Vec((0, 0, 1)); ph = [2.5, 1.3, .1, -1.0][i % 4] + q.uniform(-.3, .3); o = c(a) + (ra * cos(ph) + f * sin(ph)) * .022; out = ra * cos(ph) + f * (sin(ph) + .35); d = tg + out.normalized() * q.uniform(.30, .62); o.z = max(o.z, .02); L = q.uniform(.105, .15)
        if o.z + d.normalized().z * L < .008: d.z = max(d.z, .02)
        S.add(o, d, out.normalized(), L, L * .46, out, bend=-.12, soft=.55)
    S.done(); m.tube([tuple(c(2 * pi * k / 28, z=.038)) for k in range(28)], .026, 'spruce_core', seg=6, closed=True)
    for i in range(15):
        a = q.uniform(0, 2 * pi)
        if abs(a - 1.5 * pi) < .45: continue
        o = c(a, R + q.uniform(-.03, .035), .085)
        for k in range(q.choice((2, 3, 3))): m.blob(.0062, 'berry_red', o.x + q.uniform(-.010, .010), o.y + q.uniform(-.010, .010), o.z + q.uniform(-.004, .006), sub=1, amp=.02)
    b = Vec((0, cy - R + .012, .105)); w = .046   # the bow: two loops, two tails, a knot
    for s in (-1, 1):
        P = []
        for k in range(15):
            t = k / 14; a = pi * 2 * t; x = .098 * sin(a / 2) ** .8 * (1 - .10 * sin(a)); y = .034 * sin(a) * (.4 + .6 * sin(a / 2)); z = .020 * sin(a / 2) - .010 * (1 - t); P.append(((b.x + s * x, b.y + y + .012 * sin(a / 2), b.z + z * .6), (s * .10, .12 * cos(a / 2), 1)))
        strip(m, P, lambda t: w * (.45 + .75 * sin(pi * t) ** .6), 'ribbon_red'); P = []
        for k in range(9): t = k / 8; P.append(((b.x + s * (.006 + .062 * t + .008 * sin(5 * t)), b.y - .175 * t, b.z - .008 + .014 * sin(7 * t + s) * t - .02 * t), (1, s * .30, .25 * sin(4 * t))))
        strip(m, P, lambda t: w * (.5 + .5 * min(1, 2.4 * t)), 'ribbon_red')
    m.blob(.019, 'ribbon_red', b.x, b.y, b.z + .004, sub=2, amp=.10, sq=(1, 1.1, .75)); B = []
    for i in range(34): a = 2 * pi * (i + .5) / 34 + q.uniform(-.05, .05); r = R + [.052, -.030, .012][i % 3]; B.append([round(r * cos(a), 4), round(cy + r * sin(a), 4), [.060, .068, .098][i % 3]])
    m.meta['bulbs'] = [p for p in B if not (abs(p[0]) < .10 and p[1] < cy - .12 and p[1] > cy - .24)]; m.meta['hang'] = cy; return m
run()
