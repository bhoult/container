"""House plants, modelled leaf by leaf."""
from props import *; from storage import trailing
def pot_cyl(m, r, h, mt, r0=None, at=(0, 0, 0), fill=.03, n=40): r0 = r0 or r * .92; vessel(m, [(r0, 0), (r, h - .001), (r, h)], mt, at, n, .010, .008); soil(m, r - .009, h - fill, at, .010, 24)
def basket_round(m, r0, rm, r1, h, at=(0, 0, 0), handles=True, n=40):
    """Bellied seagrass basket."""
    P = curve_prof([(r0, 0), (r0 + .012, .02), (rm, h * .45), (r1 + .006, h * .90), (r1, h)], 4); k = round(tau * rm * BK * 6) / 6 / (tau * rm)
    def wall(o): return lambda u, v: (lambda i, f: (lambda r, y: ((r - o) * cos(tau * v), y, (r - o) * sin(tau * v)))(P[i][0] * (1 - f) + P[i + 1][0] * f, P[i][1] * (1 - f) + P[i + 1][1] * f))(min(len(P) - 2, int(u * (len(P) - 1))), u * (len(P) - 1) - min(len(P) - 2, int(u * (len(P) - 1))))
    U = lambda u, v: (v * tau * rm * k, u * h * 1.05 * BK); nu = len(P) - 1; m.add(grid(wall(0), nu, n, U, closed_v=True).flip(), 'basket_weave', at=at, smooth=60); m.add(grid(wall(.012), nu, n, U, closed_v=True), 'basket_weave', at=at, smooth=60); m.add(uvk(cyl(r0, .012, n, uv='box'), BK), 'basket_weave', at=at); m.add(tube(arc_pts((at[0], at[1] + h, at[2]), r1 - .006, 0, 360, n, 'xz')[:-1], .0095, 7, closed=True, uvk=BK), 'basket_weave')
    if handles:
        for s in (-1, 1): m.add(tube(catmull([(at[0] + s * (r1 - .006), at[1] + h - .01, at[2] - .055), (at[0] + s * (r1 + .010), at[1] + h + .035, at[2] - .045), (at[0] + s * (r1 + .014), at[1] + h + .058, at[2]), (at[0] + s * (r1 + .010), at[1] + h + .035, at[2] + .045), (at[0] + s * (r1 - .006), at[1] + h - .01, at[2] + .055)], 4), .0075, 7, uvk=BK), 'basket_weave')
def along(P, t): j = min(len(P) - 2, max(0, int(t * (len(P) - 1)))); f = t * (len(P) - 1) - j; a, b = np.array(P[j]), np.array(P[j + 1]); return a * (1 - f) + b * f, (b - a) / (np.linalg.norm(b - a) + 1e-9)
def head(yaw, pit): return np.array([sin(rad(yaw)) * cos(rad(pit)), sin(rad(pit)), cos(rad(yaw)) * cos(rad(pit))])

@model('plant_tall_a', 'floor', 'decor', '--tex 512 --proxy 900', tags=['plant', 'fiddle leaf fig', 'tall'])
def _(m):
    pot_cyl(m, .165, .30, 'lib_concrete_smooth', .145); k = 0
    for sx, sz, H, lean, n, y0 in ((-.02, .01, 1.22, .05, 32, .46), (.035, -.02, .96, -.13, 18, .64)):
        P = [(sx + lean * (y / H) ** 1.6 + .012 * sin(y * 6 + k), .25 + y, sz + .03 * (y / H) ** 2 * (1 if k == 0 else -2) + .010 * cos(y * 5)) for y in np.linspace(0, H - .06, 16)]; m.add(tube(P, list(np.linspace(.0125, .0055, 16)), 8, uvk=7), 'bark', smooth=70)
        for i in range(n):
            t = i / (n - 1); y = y0 + (H + .20 - y0) * t ** .92; b, _d = along(P, min(1, max(0, (y - .25) / (H - .06)))); yaw = i * 137.5 + random.uniform(-16, 16) + k * 60; L = (.28 - .06 * abs(t - .45) - .25 * max(0, t - .8)) * random.uniform(.84, 1.12); pit = -8 + 70 * t ** 1.5 + random.uniform(-14, 14); s = .035 + .015 * random.random(); d = head(yaw, max(pit, 5))
            m.add(tube([tuple(b), tuple(b + d * s * .5), tuple(b + d * s)], [.0030, .0024, .0022], 5), 'stem_green', smooth=70); place_leaf(m, leaf(L, L * random.uniform(.64, .76), 'fiddle', random.uniform(.35, .95), random.uniform(.10, .30), 0, .035, 9, 6), 'leaf_fig', tuple(b + d * s * .97), yaw, pit, random.uniform(-14, 14))
        k += 1
@model('plant_tall_b', 'floor', 'decor', '--tex 512 --proxy 900', tags=['plant', 'olive tree', 'tall', 'basket'])
def _(m):
    basket_round(m, .135, .185, .160, .30); soil(m, .155, .25, (0, 0, 0), .012, 20); r = random
    trunk = catmull([(0, .24, 0), (.012, .50, .008), (-.014, .78, -.010), (.016, 1.02, .006)], 5); m.add(tube(trunk, list(np.linspace(.0145, .0095, len(trunk))), 8, uvk=7), 'bark', smooth=70); limbs = []
    for i in range(8):
        b, _d = along(trunk, .62 + .38 * i / 7); yaw = i * 137.5 + r.uniform(-15, 15); pit = r.uniform(48, 70) + (12 if i == 7 else 0); L = r.uniform(.34, .46) * (1.2 if i == 7 else 1); P = [tuple(b)]
        for s in range(6): pit += r.uniform(-9, 6); yaw += r.uniform(-14, 14); P.append(tuple(np.array(P[-1]) + head(yaw, pit) * L / 6))
        m.add(tube(P, list(np.linspace(.0062, .0022, 7)), 5, uvk=7), 'bark', smooth=70); limbs.append((P, yaw, L))
    def twig(b, yaw, pit, L):
        P = [tuple(b)]
        for s in range(5): pit += r.uniform(-14, 3); yaw += r.uniform(-9, 9); P.append(tuple(np.array(P[-1]) + head(yaw, pit) * L / 5))
        m.add(tube(P, [.0017, .0016, .0014, .0012, .0010, .0008], 4), 'stem_dry', smooth=70); n = int(L / .0135)
        for j in range(n):
            t = .06 + .94 * j / (n - 1); q, d = along(P, min(.999, t)); y0 = math.degrees(atan2(d[0], d[2])); s = 1 if j % 2 else -1; W = r.uniform(.050, .068) * (1 - .30 * t); g = leaf(W, W * .27, 'lance', r.uniform(-.2, .5), .25, 0, 0, 3, 2); place_leaf(m, g, 'leaf_olive', tuple(q), y0 + s * r.uniform(38, 70), r.uniform(-15, 48), r.uniform(-50, 50))
        place_leaf(m, leaf(.05, .012, 'lance', .2, .2, 0, 0, 3, 2), 'leaf_olive', P[-1], yaw, pit)
    for P, yaw, L in limbs:
        for k in range(9): t = .16 + .84 * k / 8; q, d = along(P, min(.999, t)); y0 = math.degrees(atan2(d[0], d[2])); p0 = math.degrees(math.asin(max(-1, min(1, d[1])))); s = 1 if k % 2 else -1; twig(q, y0 + (s * r.uniform(28, 62) if k < 8 else 0), p0 + r.uniform(-40, 14), r.uniform(.13, .22))
def monstera_leaf(L, W, droop, lobes=6):
    """Split leaf: rows of quads between veins; the slits are simply left out."""
    us, keep = [0.], []
    for i in range(lobes): a, b = .14 + .74 * i / lobes, .14 + .74 * (i + 1) / lobes; us += ([a] if i == 0 else []) + [a + (b - a) * .80, b]; keep += ([1] if i == 0 else []) + [1, 0]
    us += [1.]; keep += [1]; wid = lambda t: (max(0, 1 - ((t - .30) / .70) ** 2) ** .72 if t > .30 else max(0, 1 - ((.30 - t) / .44) ** 2) ** .5); V, F, UV = [], [], []; sv = (0, .42, .75, 1.); idx = {}
    for i, u in enumerate(us):
        for g in (-1, 1):
            for j, s in enumerate(sv):
                w = W / 2 * wid(min(.995, u)); lag = .16 * s ** 1.3 * (1 - u) - .20 * s ** 2 * max(0, .20 - u) * 2; t = u + lag; a = droop * t; x = g * s * w; rise = .22 * s * w - .30 * s * s * w * .9 + .010 * sin(u * 20 + g) * s; idx[i, g, j] = len(V); V.append((x, -L * (1 - cos(a)) / droop + rise * cos(a), L * sin(a) / droop + rise * sin(a))); UV.append((.02 + .96 * min(1, t), .5 + g * s * .48 * wid(min(.995, u))))
    for i in range(len(us) - 1):
        for g in (-1, 1):
            for j in range(3):
                if j and not keep[i]: continue
                q = [idx[i, g, j], idx[i + 1, g, j], idx[i + 1, g, j + 1], idx[i, g, j + 1]]; F.append(q if g > 0 else q[::-1])
    return Part(V, F, [[UV[k] for k in f] for f in F])
@model('plant_mid_a', 'floor', 'decor', '--tex 512 --proxy 700', tags=['plant', 'monstera'])
def _(m):
    pot_cyl(m, .150, .26, 'lib_ceramic_white', .120); n = 15
    for i in range(n):
        t = i / (n - 1); yaw = i * 137.5 + random.uniform(-14, 14); H = .24 + .52 * t + random.uniform(-.04, .04); R = .25 * (1 - .55 * t) + .04; d = head(yaw, 0); b = np.array([0, .24, 0]) + d * .03; e = np.array([0, .24 + H * .80, 0]) + d * R; mid = (b + e) / 2 + np.array([0, H * .18, 0]); P = catmull([tuple(b), tuple(mid), tuple(e)], 4); m.add(tube(P, list(np.linspace(.0052, .0034, len(P))), 6), 'stem_green', smooth=70)
        L = random.uniform(.24, .33) * (1 - .25 * abs(t - .5)); place_leaf(m, monstera_leaf(L, L * .98, random.uniform(.5, 1.1)), 'leaf_monstera', tuple(e - d * .015), yaw + random.uniform(-12, 12), random.uniform(-32, 4) + 22 * t, random.uniform(-16, 16))
@model('plant_mid_b', 'floor', 'decor', '--tex 512 --proxy 500', tags=['plant', 'snake plant', 'stand'])
def _(m):
    vessel(m, [(.115, 0), (.135, .02), (.138, .22), (.138, .24)], 'ceramic_cream', (0, .10, 0), 40, .009, .010); soil(m, .130, .31, (0, 0, 0), .008, 20)
    for i in range(4): a = rad(45 + 90 * i); x, z = .146 * cos(a), .146 * sin(a); m.box(x - .010, x + .010, 0, .24, z - .010, z + .010, 'lib_oak_light', .003, 'y')
    for a in (45, 135): m.bar((-.14 * cos(rad(a)), .088, -.14 * sin(rad(a))), (.14 * cos(rad(a)), .088, .14 * sin(rad(a))), .016, .022, 'lib_oak_light', .002, (0, 1, 0))
    n = 17
    for i in range(n):
        yaw = i * 137.5; rr = .085 * math.sqrt((i + .5) / n); H = (.62 - 2.2 * rr) * random.uniform(.82, 1.15) + .08; W = random.uniform(.045, .062); lean = random.uniform(4, 13) * (rr / .06); tw = random.uniform(-50, 50); wf = lambda u: W / 2 * (.62 + .38 * sin(pi * min(1, u * .9 + .1))) * (1 - smoothstep(.72, 1, u) ** 1.6 * .98)
        g = grid(lambda u, v: (lambda s, a: (s * wf(u) * cos(a) - .010 * (1 - s * s) * sin(a) * (1 - u * .5), H * u, s * wf(u) * sin(a) + .010 * (1 - s * s) * cos(a) * (1 - u * .5) + .012 * sin(u * 5 + i) * u))(2 * v - 1, rad(tw) * u), 9, 4, lambda u, v: (.02 + .96 * u * H / .8, .02 + .96 * v)); m.add(g, 'leaf_snake', at=(rr * sin(rad(yaw)), .305, rr * cos(rad(yaw))), rot=(lean, yaw + random.uniform(-25, 25), 0), smooth=80)
@model('plant_small_a', 'counter', 'decor', '--tex 512', tags=['plant', 'succulent', 'small'])
def _(m): m.add(ph1('potted_plant_04', tris=3600, size=512), 'x', scale=.78, smooth=60)
@model('plant_small_b', 'counter', 'decor', '--tex 512', tags=['plant', 'pilea', 'small'])
def _(m):
    vessel(m, [(.046, 0), (.062, .01), (.066, .10), (.066, .112)], 'ceramic_terracotta', (0, 0, 0), 32, .006, .006); m.add(lathe([(0, -.012), (.070, -.012), (.078, -.002), (.078, .002), (.072, .002), (.066, -.006), (0, -.006)], 32), 'ceramic_terracotta', at=(0, .012, 0)); soil(m, .060, .100, (0, .012, 0), .006, 14, 'soil_dark'); n = 30
    for i in range(n):
        t = i / (n - 1); yaw = i * 137.5; R = .125 * (1 - t) ** .6 + .012; H = .035 + .125 * t ** .8 + random.uniform(-.008, .008); d = head(yaw, 0); b = np.array([0, .108 + .03 * t, 0]) + d * .008; e = np.array([0, .115 + H, 0]) + d * R; P = [tuple(b), tuple((b + e) / 2 + np.array([0, .018, 0])), tuple(e)]; m.add(tube(P, .0010, 4), 'stem_green', smooth=70); W = random.uniform(.038, .056) * (1 - .35 * t); q = grid(lambda u, v: (u * W / 2 * cos(tau * v), .16 * W * u * u, W * .30 + u * W / 2 * sin(tau * v)), 2, 11, lambda u, v: (.5 + .42 * u * sin(tau * v), .5 + .42 * u * cos(tau * v)), closed_v=True).flip(); place_leaf(m, q, 'leaf_pothos', tuple(e), yaw, random.uniform(-38, -8) + 40 * t, random.uniform(-10, 10))
@model('plant_hanging', 'ceiling', 'decor', '--tex 512 --proxy 500', tags=['plant', 'hanging', 'pothos', 'macrame'])
def _(m):
    m.add(tube(arc_pts((0, -.018, 0), .016, 0, 360, 14, 'xy')[:-1], .0028, 6, closed=True), 'lib_brass'); y, r = -.66, .085; C = 'cream'
    for i in range(4): a = rad(45 + 90 * i); q = (cos(a), sin(a)); m.add(tube([(0, -.034, 0), (.55 * r * q[0], -.30, .55 * r * q[1]), ((r + .004) * q[0], y + .155, (r + .004) * q[1]), ((r + .004) * q[0], y + .07, (r + .004) * q[1]), (.055 * q[0], y - .004, .055 * q[1]), (0, y - .022, 0)], .0026, 5), C, smooth=60); m.add(tube([(.006 * q[0], y - .02, .006 * q[1]), (.012 * q[0], y - .08, .012 * q[1]), (.016 * q[0], y - .16, .010 * q[1])], .0024, 4), C)
    m.add(lathe([(0, -.018), (.010, -.014), (.012, 0), (.009, .012), (0, .016)], 10), C, at=(0, y - .022, 0)); trailing(m, 0, y, 0, r, 9, .52, 0, 320, 'ceramic_stone', 13)
@model('cactus_pot', 'floor', 'decor', '--tex 512 --proxy 400', tags=['plant', 'cactus', 'desert'])
def _(m):
    vessel(m, [(.095, 0), (.125, .16), (.125, .161), (.138, .163), (.140, .20), (.139, .205)], 'ceramic_terracotta', (0, 0, 0), 40, .009, .006); soil(m, .128, .185, (0, 0, 0), .008, 20)
    for x, z, R, H, lx, lz in ((0, 0, .050, .62, .01, 0), (.062, .030, .036, .38, .05, .02), (-.060, .026, .032, .26, -.045, .02), (.005, -.062, .030, .20, 0, -.03)):
        k = 11; f = lambda u, v: (lambda t, y, r: (x + lx * u + r * cos(t), .175 + y, z + lz * u + r * sin(t)))(tau * v, H * u if u < .88 else H * (.88 + .12 * sin((u - .88) / .12 * pi / 2)), R * (.86 + .14 * min(1, u * 5)) * (math.sqrt(max(0, 1 - max(0, (u - .86) / .1401) ** 2))) * (1 + .13 * abs(cos(tau * v * k / 2)) * 1.0 - .06) * (1 + .03 * sin(u * 17 + x * 90)))
        m.add(grid(f, 15, k * 4, closed_v=True).flip(), 'cactus', smooth=50)
        for i in range(k):
            for j in range(int(H / .042)):
                u = .05 + .86 * j / int(H / .042); c = np.array(f(u, i / k)); o = c - np.array([x + lx * u, c[1], z + lz * u]); o /= np.linalg.norm(o) + 1e-9; s = np.cross(o, [0, 1, 0]); V = [c]; F = []
                for a in (0, 2.1, 4.2): d = o * .55 + s * cos(a) * .8 + np.array([0, 1, 0]) * sin(a) * .8; e = c + d * .011; p = np.cross(d, o) * .0011; n0 = len(V); V += [c + p, c - p, e]; F.append((n0, n0 + 1, n0 + 2))
                m.add(Part(V, F, [[(0, 0)] * 3] * 3), 'straw:cloth', smooth=0)
mat('cactus', '5d7a55', .6)
